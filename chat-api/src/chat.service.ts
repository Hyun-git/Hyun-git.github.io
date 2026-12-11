import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException
} from "@nestjs/common";
import { citationsFor, PUBLIC_KNOWLEDGE, searchKnowledge } from "./knowledge";
import { ANSWER_PROVIDER, AnswerProvider, ConversationMessage } from "./providers";
import { InMemoryRateLimiter } from "./rate-limiter";

export interface ChatReply {
  answer: string;
  citations: ReturnType<typeof citationsFor>;
  supported: boolean;
}

export const ABSTAIN_ANSWER = "공개된 자료에서 확인할 근거를 찾지 못했습니다.";
const PERSONAL_CONTRIBUTION_QUESTION = new RegExp(
  [
    String.raw`(?:내가|제가|저는|내\s*역할|제\s*역할|맡은|담당|기여|주도)`,
    String.raw`직접\s*(?:개발|구현|작업|만들(?!어지|어져|어졌|어진|어질)|사용)`,
    String.raw`(?:어떤|무슨|어느)\s*(?:일|작업|업무|역할|기능|부분).{0,30}(?:하셨|하신|했|맡|담당|구현|개발|설계|수행|사용|만드셨|만드신|만들었|만든|만들(?!어지|어져|어졌|어진|어질))`,
    String.raw`(?:어떤|무슨|어느)\s*(?![^?]{0,12}(?:기술|스택|언어|프레임워크|라이브러리|도구))[^?]{0,24}(?:맡으셨|맡으신|담당하셨|기여하셨|주도하셨|직접|구현|개발|설계|수행|만드셨|만드신|만들었|만든|만들(?!어지|어져|어졌|어진|어질))`,
    String.raw`(?:뭐|뭘|무엇).{0,16}(?:하셨|하신|했|맡|담당|구현|개발|설계|수행|사용|만드셨|만드신|만들었|만든|만들(?!어지|어져|어졌|어진|어질))`,
    String.raw`(?:하셨|하신|맡으셨|맡으신|만드셨|만드신|담당하셨|기여하셨|구현하셨|개발하셨|설계하셨|수행하셨|사용하셨|사용하신)`,
    String.raw`(?:개발|구현|설계|수행|만들(?!어지|어져|어졌|어진|어질)|맡|담당|기여).{0,12}(?:한|했던|했|하셨|하신)`,
    String.raw`(?:하셨던|하신|했던)\s*(?:일|작업|업무|역할|기능|부분|기술)`
  ].join("|"),
  "u"
);
const PERSONAL_CONTRIBUTION_UNCONFIRMED =
  "현재 공개된 프로젝트 자료에는 프로젝트 전체 설명만 있고, 개인별 담당 범위는 확인되지 않습니다.";
const EXPLICIT_PERSONAL_CONTRIBUTION_QUESTION =
  /(?:내가|제가|저는|내\s*역할|제\s*역할|맡은|담당|기여|주도|직접\s*(?:개발|구현|작업|만들|사용))/u;
const HONORIFIC_PERSONAL_ACTION_QUESTION =
  /(?:하셨|하신|맡으셨|맡으신|만드셨|만드신|담당하셨|기여하셨|구현하셨|개발하셨|설계하셨|수행하셨|사용하셨|사용하신)/u;
const PROJECT_METHOD_QUESTION =
  /(?:(?:어떤|무슨|어느)\s*[^?]{0,12}(?:기술|스택|언어|프레임워크|라이브러리|도구|툴|방식|방법)|(?:뭐|뭘|무엇)\s*(?:로|으로))/u;

function isPersonalContributionQuestion(question: string): boolean {
  if (EXPLICIT_PERSONAL_CONTRIBUTION_QUESTION.test(question)) return true;
  if (HONORIFIC_PERSONAL_ACTION_QUESTION.test(question)) return true;
  if (PROJECT_METHOD_QUESTION.test(question)) return false;
  return PERSONAL_CONTRIBUTION_QUESTION.test(question);
}

@Injectable()
export class ChatService {
  constructor(
    @Inject(ANSWER_PROVIDER) private readonly provider: AnswerProvider,
    private readonly rateLimiter: InMemoryRateLimiter
  ) {}

  async reply(
    question: string,
    history: ConversationMessage[],
    clientId: string,
    signal?: AbortSignal
  ): Promise<ChatReply> {
    const enabled = process.env.PUBLIC_CHAT_ENABLED ??
      (process.env.NODE_ENV === "production" ? "false" : "true");
    if (enabled.toLocaleLowerCase() !== "true") {
      throw new ServiceUnavailableException("현재 채팅을 사용할 수 없습니다.");
    }

    this.validateRequest(question, history);
    this.rateLimiter.consume(clientId);
    const priorUserMessages = history.filter((message) => message.role === "user");
    let evidence = searchKnowledge(question, PUBLIC_KNOWLEDGE, 3);
    if (evidence.length === 0 && priorUserMessages.length > 0) {
      const recentContext = priorUserMessages.slice(-4).map((message) => message.content).join(" ");
      evidence = searchKnowledge(recentContext + " " + question, PUBLIC_KNOWLEDGE, 3);
    }
    if (evidence.length === 0) {
      return { answer: ABSTAIN_ANSWER, citations: [], supported: false };
    }

    if (
      isPersonalContributionQuestion(question) &&
      evidence.every((document) => !document.individualContribution)
    ) {
      const citations = citationsFor(evidence.map((document) => document.id), evidence);
      return {
        answer: PERSONAL_CONTRIBUTION_UNCONFIRMED,
        citations,
        supported: citations.length > 0
      };
    }

    let generated;
    try {
      generated = await this.provider.answer(question, priorUserMessages, evidence, signal);
    } catch {
      if (signal?.aborted) {
        throw new ServiceUnavailableException("요청이 중지되었습니다.");
      }
      throw new BadGatewayException("답변 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    }

    const answer = generated.answer.trim().slice(0, 4_000);
    const citations = citationsFor(generated.citationIds, evidence);
    if (!answer || citations.length === 0) {
      return { answer: ABSTAIN_ANSWER, citations: [], supported: false };
    }
    return { answer, citations, supported: true };
  }

  private validateRequest(question: string, history: ConversationMessage[]): void {
    if (!question.trim()) throw new BadRequestException("질문을 입력해 주세요.");
    if (question.length > 2_000) throw new BadRequestException("질문이 너무 깁니다.");
    if (history.length > 12) throw new BadRequestException("대화 문맥이 너무 깁니다.");
    const total = question.length + history.reduce((sum, message) => sum + message.content.length, 0);
    if (total > 8_000) throw new BadRequestException("요청 문맥이 너무 깁니다.");
  }
}

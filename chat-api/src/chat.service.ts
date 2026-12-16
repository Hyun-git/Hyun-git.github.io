import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException
} from "@nestjs/common";
import { citationsFor, KnowledgeDocument, mentionsCareerPage, mentionsCareerWork, mentionsProject, PUBLIC_KNOWLEDGE } from "./knowledge";
import { ANSWER_PROVIDER, AnswerProvider, ConversationMessage } from "./providers";
import { InMemoryRateLimiter } from "./rate-limiter";
import { HybridKnowledgeRetriever, KNOWLEDGE_RETRIEVER, KnowledgeRetriever } from "./retrieval";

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
const PERSONAL_ROLE = /(?:나의|저의|본인(?:의)?|개인(?:의)?|자신(?:의)?)\s*역할/u;
const EXPLICIT_PERSONAL_CONTRIBUTION_QUESTION =
  /(?:내가|제가|저는|내\s*역할|제\s*역할|맡은|담당|기여|주도|직접\s*(?:개발|구현|작업|만들|사용))/u;
const HONORIFIC_PERSONAL_ACTION_QUESTION =
  /(?:하셨|하신|맡으셨|맡으신|만드셨|만드신|담당하셨|기여하셨|구현하셨|개발하셨|설계하셨|수행하셨|사용하셨|사용하신)/u;
const PROJECT_METHOD_QUESTION =
  /(?:(?:어떤|무슨|어느)\s*[^?]{0,12}(?:기술|스택|언어|프레임워크|라이브러리|도구|툴|방식|방법)|(?:뭐|뭘|무엇)\s*(?:로|으로))/u;
const CLEAR_FOLLOW_UP_CUE =
  /(?:^|\s)(?:(?:그|이|해당)\s*(?:기능|프로젝트|부분|작업|내용)|그때|그건|그게|그거|그것|거기서|(?:그럼|그렇다면)(?:[,\s]|$))/u;
const PUBLIC_WORK_INTENT =
  /프로젝트|기능|역할|업무|기여|담당|기간|기술|스택|언어|도구|라이브러리|프레임워크|개발|구현|설계|배포|운영|모니터링|안정성|성능|비용\s*예측|이미지\s*처리|과금|정산|로깅|채점|컨테이너|인프라/u;
// Match whole Latin technology names (including before Korean particles).
const techNames = new Set(["Node.js", ...PUBLIC_KNOWLEDGE.flatMap((document) =>
  document.keywords.filter((keyword) => /^[a-z][a-z0-9 ./-]*$/iu.test(keyword))
)]);
const PUBLIC_TECH_NAME = new RegExp(
  "(?<![a-z0-9_])(?:" + [...techNames].map((name) =>
    name.replaceAll(".", "\\.").replaceAll(" ", "\\s+")
  ).join("|") + ")(?![a-z0-9_])", "iu"
);
const TOPIC_SWITCH = /말고(?:는)?|대신(?:에)?|무관(?:한|하게)|(?:상관|관련|관계)(?:이|가|은|는|도)?\s*없(?:는|이|게)/u;
const WEATHER_QUERY =
  /날씨|일기\s*예보|기상\s*예보|기온|강수(?:량|확률)|\bweather\b|하늘에?\s*구름|구름(?:이|은|도)?\s*(?:많(?:아|았|을까|나요|은가)|끼(?:었|어|나)|꼈|걷히|걷혔|잔뜩|한\s*점)|(?:비|눈)(?:가|이)?\s*(?:오나요|올까|와요|왔나요)/iu;
const INTERVIEW_QUERY = /면접|인터뷰|\binterviews?\b/iu;
const FOOD_QUERY =
  /점심|저녁\s*(?:밥|메뉴|식사)|아침\s*(?:밥|메뉴|식사)|식사|음식|식당|맛집|구내식당|회식|메뉴|뭐\s*먹|무엇을?\s*먹|\b(?:meals?|menus?|food|lunch|dinner|breakfast)\b/iu;
const COMPENSATION_QUERY =
  /연봉|월급|급여|임금|(?:^|\s)보수(?:는|가|를|\s|$)|성과급|보너스|인센티브|스톡\s*옵션|보상(?!\s*트랜잭션)|\b(?:salary|salaries|compensation|paycheck|wages?|bonus)\b/iu;

function scopedQuestion(input: string): string | undefined {
  if ([WEATHER_QUERY, INTERVIEW_QUERY, FOOD_QUERY, COMPENSATION_QUERY].some((pattern) => pattern.test(input))) {
    return undefined;
  }
  let question = input;
  const change = TOPIC_SWITCH.exec(question);
  if (change) {
    const replacement = question.slice(change.index + change[0].length).trim();
    if (/무관|상관|관련|관계/u.test(change[0]) && /추천/u.test(replacement) &&
        !mentionsPublicTopic(replacement) && !PUBLIC_TECH_NAME.test(replacement)) return undefined;
    const prefix = question.slice(0, change.index).trimEnd().split(/\s+/u);
    // The noun immediately before the contrast is excluded. "MCP에서 비용 예측 말고"
    // excludes a feature, while "MCP 말고" excludes the project itself.
    const excluded = prefix.at(-1) ?? "";
    if (mentionsPublicTopic(excluded) || /^(?:프로젝트|업무|포트폴리오|그거|그것)/u.test(excluded)) {
      if (!mentionsPublicTopic(replacement)) return undefined;
      prefix.pop();
      while (prefix.length && (mentionsPublicTopic(prefix.at(-1)!) || /^(?:그|이|해당)$/u.test(prefix.at(-1)!))) {
        prefix.pop();
      }
      question = [...prefix, replacement].join(" ");
    }
  }
  // A reference to a time or place identifies no work topic by itself.
  if (CLEAR_FOLLOW_UP_CUE.test(question) && !PUBLIC_WORK_INTENT.test(question) &&
      !mentionsPublicTopic(question) && !PUBLIC_TECH_NAME.test(question)) return undefined;
  return question;
}

function mentionsPublicTopic(value: string): boolean {
  const projectMentioned = PUBLIC_KNOWLEDGE
    .filter((document) => document.id !== "resume")
    .some((document) => mentionsProject(value, document.id));
  return projectMentioned || mentionsCareerPage(value);
}

function recentTopicContext(priorUserMessages: ConversationMessage[]): string | undefined {
  for (const message of priorUserMessages.slice(-4).reverse()) {
    const topic = scopedQuestion(message.content);
    if (!topic) break;
    if (mentionsPublicTopic(topic)) return topic;
    if (!CLEAR_FOLLOW_UP_CUE.test(topic)) break;
  }
  return undefined;
}

function personalEvidenceForQuestion(
  question: string,
  evidence: KnowledgeDocument[],
  topicContext?: string
): KnowledgeDocument[] {
  const topic = topicContext ?? question;
  const explicitlyMentionedProjects = PUBLIC_KNOWLEDGE
    .filter((document) => document.id !== "resume")
    .filter((document) => mentionsProject(topic, document.id));

  return evidence.filter((document) => {
    if (!document.individualContribution) return false;
    if (explicitlyMentionedProjects.length > 0) {
      return explicitlyMentionedProjects.every((project) => mentionsProject(document.content, project.id));
    }
    return document.id === "resume" && mentionsCareerWork(topic);
  });
}

function isPersonalContributionQuestion(question: string): boolean {
  if (PERSONAL_ROLE.test(question)) return true;
  if (EXPLICIT_PERSONAL_CONTRIBUTION_QUESTION.test(question)) return true;
  if (HONORIFIC_PERSONAL_ACTION_QUESTION.test(question)) return true;
  if (PROJECT_METHOD_QUESTION.test(question)) return false;
  return PERSONAL_CONTRIBUTION_QUESTION.test(question);
}

function asksWhyFarmemeChoseFormat(question: string, topic: string, evidence: KnowledgeDocument[]): boolean {
  return evidence.some(({ id }) => id === "farmeme") && mentionsProject(topic, "farmeme") &&
    /\b(?:webp|jpeg|png)\b/iu.test(topic) &&
    /왜|이유|근거|배경|목적/u.test(question) &&
    /선택|채택|도입|결정|쓴|썼|쓰게|사용한|사용했|적용한|택한|바꾼|바꿨|전환한|전환했|골랐/u.test(question);
}

@Injectable()
export class ChatService {
  constructor(
    @Inject(ANSWER_PROVIDER) private readonly provider: AnswerProvider,
    private readonly rateLimiter: InMemoryRateLimiter,
    @Optional()
    @Inject(KNOWLEDGE_RETRIEVER)
    private readonly knowledgeRetriever: KnowledgeRetriever = new HybridKnowledgeRetriever()
  ) {}

  async reply(
    input: string,
    history: ConversationMessage[],
    clientId: string,
    signal?: AbortSignal
  ): Promise<ChatReply> {
    const enabled = process.env.PUBLIC_CHAT_ENABLED ??
      (process.env.NODE_ENV === "production" ? "false" : "true");
    if (enabled.toLocaleLowerCase() !== "true") {
      throw new ServiceUnavailableException("현재 채팅을 사용할 수 없습니다.");
    }

    this.validateRequest(input, history);
    this.rateLimiter.consume(clientId);
    const question = scopedQuestion(input);
    if (!question) return { answer: ABSTAIN_ANSWER, citations: [], supported: false };
    const priorUserMessages = history.filter((message) => message.role === "user");
    const followUpContext = !mentionsPublicTopic(question) && CLEAR_FOLLOW_UP_CUE.test(question)
      ? recentTopicContext(priorUserMessages)
      : undefined;
    const asksAboutPersonalWork = isPersonalContributionQuestion(input);
    let evidence: KnowledgeDocument[];
    try {
      evidence = await this.knowledgeRetriever.retrieve(question, {
        contextText: followUpContext,
        allowSemantic: !asksAboutPersonalWork,
        signal
      });
    } catch {
      if (signal?.aborted) throw new ServiceUnavailableException("요청이 중지되었습니다.");
      throw new BadGatewayException("자료 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    }
    if (evidence.length === 0) {
      return { answer: ABSTAIN_ANSWER, citations: [], supported: false };
    }

    if (asksAboutPersonalWork) {
      const personalEvidence = personalEvidenceForQuestion(question, evidence, followUpContext);
      if (personalEvidence.length === 0) {
        return {
          answer: PERSONAL_CONTRIBUTION_UNCONFIRMED,
          citations: [],
          supported: false
        };
      }
      evidence = personalEvidence;
    }

    // The linked compression note explains available formats, not a Farmeme design decision.
    if (asksWhyFarmemeChoseFormat(question, [followUpContext, question].join(" "), evidence)) {
      return {
        answer: "Farmeme 공개 자료에서는 이미지 포맷별 압축 특성을 설명합니다. 프로젝트가 특정 포맷을 선택한 이유는 공개 자료에서 확인되지 않습니다.",
        citations: [],
        supported: false
      };
    }

    let generated;
    try {
      const relevantHistory: ConversationMessage[] = followUpContext ? [{ role: "user", content: followUpContext }] : [];
      generated = await this.provider.answer(question, relevantHistory, evidence, signal);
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

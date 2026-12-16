export interface KnowledgeDocument {
  id: string;
  title: string;
  url: string;
  locator: string;
  summary: string;
  content: string;
  individualContribution: string | null;
  keywords: string[];
}

export interface Citation {
  id: string;
  title: string;
  url: string;
  locator: string;
}

// Only already-published content is included. Local resume files and drafts
// are intentionally excluded; the public Resume page record is listed below.
export const PUBLIC_KNOWLEDGE: KnowledgeDocument[] = [
  {
    id: "mcp-sidechat",
    title: "MCP Sidechat",
    url: "https://hyun-git.github.io/projects/mcp",
    locator: "Project Overview · Key Features · Technical Challenges",
    summary:
      "2025년 7월부터 2026년 3월까지 진행한 MCP Sidechat 프로젝트다. LLM과 MCP를 사용해 클라우드 콘솔을 대화형으로 다루는 인터페이스를 만들었으며, 리소스 추천, 비용 예측·모니터링, 제품 가이드 검색을 설명한다.",
    content:
      "공개 프로젝트 페이지에 따르면 MCP Sidechat은 복잡한 클라우드 콘솔 조작을 대화형 인터페이스로 풀어낸 프로젝트다. LLM과 MCP를 사용했고, 기능으로 개발 환경 템플릿 추천, 실시간 비용 예측 및 자원 모니터링, RAG 기반 제품 가이드를 설명한다. 페이지에는 데이터 보안 필터링, 비정형 지식베이스 응답 정제, JSON-RPC 규격 기반 오류 처리가 기술 과제로 적혀 있다. 기간은 2025.07–2026.03이며 기술로 Node.js, TypeScript, NestJS, MCP, LLM integration, RAG를 기재했다.",
    individualContribution: null,
    keywords: [
      "MCP", "Sidechat", "클라우드", "콘솔", "도구", "리소스", "환경",
      "추천", "비용", "모니터링", "제품", "가이드", "RAG", "JSON-RPC",
      "보안", "NestJS", "TypeScript", "LLM"
    ]
  },
  {
    id: "farmeme",
    title: "Farmeme",
    url: "https://hyun-git.github.io/projects/farmeme",
    locator: "Project Overview · Key Technical Points · Technical Challenges",
    summary:
      "2024년 3월부터 10월까지 진행한 밈 탐색·저장 서비스다. Sharp를 사용한 대용량 이미지 처리, Controller-Service-Model 분리, GitHub Actions 기반 CI/CD, PNG와 WebP/JPEG의 압축 차이를 설명한다.",
    content:
      "공개 프로젝트 페이지에 따르면 Farmeme은 추천 밈을 확인하고 키워드·카테고리로 탐색하며 반응을 남기고 이미지를 클립보드에 저장하는 앱 서비스다. 기간은 2024.03–2024.10이다. 주요 기술 내용은 Sharp를 이용한 HEIC 등 대용량 이미지의 포맷 변환·품질 압축, Controller-Service-Model 레이어 분리, Pull Request의 lint·타입 검사·단위 테스트와 main 병합 후 EC2 배포를 자동화한 GitHub Actions 파이프라인이다. PNG는 무손실 형식이라 quality 옵션만으로 크기가 줄지 않을 수 있고 WebP 또는 JPEG 변환이 필요하다는 관련 글도 링크되어 있다.",
    individualContribution: null,
    keywords: [
      "Farmeme", "밈", "meme", "추천", "검색", "탐색", "이미지", "Sharp",
      "HEIC", "PNG", "WebP", "JPEG", "압축", "CI/CD", "GitHub Actions",
      "MongoDB", "S3", "Express", "TypeScript"
    ]
  },
  {
    id: "resume",
    title: "경력 및 기술 이력",
    url: "https://hyun-git.github.io/resume",
    locator: "경력 · 구름 · 주요 업무 경험 · 기술 스택 · 학력",
    summary:
      "이력서 페이지에 따르면 구름에서 2023.01부터 2026.10까지 Full-Stack Developer로 근무하며 클라우드 개발 환경과 Arkain의 백엔드, 시험 환경 안정성, MCP 사이드챗, 배포·과금·운영 기능을 개발했다.",
    content:
      "현재 블로그의 Resume 페이지에는 구름(goorm) Full-Stack Developer 경력이 2023.01–2026.10으로 적혀 있다. 컨테이너와 IDE를 제공하는 클라우드 개발 환경을 운영하고, 글로벌 리브랜딩 프로젝트 Arkain의 백엔드와 개발자 경험 개선을 맡았다. AI 역량평가 시험 환경에서는 Redis 만료 세션 관리, S3 코드 스냅샷·Kafka 채점 요청·MongoDB 결과 상태 연결, WebSocket 재접속과 서버 종료 흐름 개선을 수행했고, SRE팀과 최대 1,000개 워크스페이스의 접속·AI 요청·채점 부하 테스트에 참여했다. MCP 기반 컨테이너 제어 사이드챗에서는 MCP Server 도구 정의·실행 로직과 기본 앱 API를 설계·개발하고, 부족한 입력을 재질문하며 설정 변경 전 확인을 받도록 했다. 도구 실행에는 인증된 서버 사용자 ID를 사용해 모델이 만든 ID가 사용자 식별을 바꾸지 못하도록 했다. 그 밖에 Deploy·Version·Image 관리 기능 통합, 사용량 기반 과금과 Redis 잠금·MongoDB 재시도, Elasticsearch 로그 관리, AppSmith 환불 대시보드·Slack 신고 연동, Kubernetes 마이그레이션 및 latency 기반 라우팅 경험이 정리되어 있다. 기술 스택은 Node.js, TypeScript, NestJS, Express, MongoDB, Elasticsearch, Redis, Kubernetes, Docker 등을 포함한다. 학력은 서울시립대학교 컴퓨터과학부이며 기간은 2017.03–2023.01이다.",
    individualContribution:
      "이 문서는 사용자의 개인 이력서로, 구름에서 맡은 역할과 수행한 업무를 개인 경력으로 설명한다.",
    keywords: [
      "이력", "이력서", "resume", "경력", "경험", "자기소개", "프로필",
      "구름", "goorm", "Arkain", "AI 역량평가", "시험 환경", "MCP",
      "사이드챗", "컨테이너", "배포", "과금", "정산", "로깅", "인프라",
      "Redis", "Kafka", "Socket.IO", "AWS S3", "Playwright", "MongoDB",
      "Elasticsearch", "NestJS", "Kubernetes", "Docker", "학력", "서울시립대학교"
    ]
  }
];

export function normalizeText(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("ko-KR");
}

// Names in the public records. Shared technology keywords cannot establish a project affiliation.
const PROJECT_NAMES: Record<string, RegExp> = {
  "mcp-sidechat": /\bmcp\b|\bsidechat\b|사이드챗/u,
  farmeme: /\bfarmeme\b/u
};
const CAREER_WORK_TOPICS =
  /구름|\bgoorm\b|\barkain\b|ai\s*역량평가|시험\s*환경|사용량\s*기반\s*과금|kubernetes\s*마이그레이션/u;

export function mentionsProject(text: string, projectId: string): boolean {
  return PROJECT_NAMES[projectId]?.test(normalizeText(text)) ?? false;
}

export function mentionsCareerWork(text: string): boolean {
  return CAREER_WORK_TOPICS.test(normalizeText(text));
}

export function mentionsCareerPage(text: string): boolean {
  return mentionsCareerWork(text) || /이력|\bresume\b|경력|서울시립대학교/u.test(normalizeText(text));
}

function tokens(value: string): string[] {
  return normalizeText(value).match(/[\p{L}\p{N}]+/gu)?.filter((token) => token.length > 1) ?? [];
}

export function searchKnowledge(
  question: string,
  documents: KnowledgeDocument[] = PUBLIC_KNOWLEDGE,
  limit = 3
): KnowledgeDocument[] {
  return searchKnowledgeWithScores(question, documents, limit).map(({ document }) => document);
}

export interface KnowledgeMatch {
  document: KnowledgeDocument;
  score: number;
}

export function searchKnowledgeWithScores(
  question: string,
  documents: KnowledgeDocument[] = PUBLIC_KNOWLEDGE,
  limit = 3
): KnowledgeMatch[] {
  const query = normalizeText(question).trim();
  const queryTokens = new Set(tokens(question));
  if (!query || queryTokens.size === 0) return [];

  return documents
    .map((document) => {
      const haystack = normalizeText(
        document.title + " " + document.summary + " " + document.content + " " + document.keywords.join(" ")
      );
      const documentTokens = new Set(tokens(haystack));
      const tokenScore = [...queryTokens].reduce(
        (score, token) => score + (documentTokens.has(token) ? 1 : 0),
        0
      );
      const phraseScore = query.length >= 3 && haystack.includes(query) ? 2 : 0;
      const keywordScore = document.keywords.reduce(
        (score, keyword) => score + (query.includes(normalizeText(keyword)) ? 2 : 0),
        0
      );
      return { document, score: tokenScore + phraseScore + keywordScore };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
}

export function citationsFor(citationIds: string[], retrieved: KnowledgeDocument[]): Citation[] {
  const retrievedById = new Map(retrieved.map((document) => [document.id, document]));
  const seen = new Set<string>();
  const citations: Citation[] = [];
  for (const id of citationIds) {
    if (seen.has(id)) continue;
    const document = retrievedById.get(id);
    if (!document) continue;
    seen.add(id);
    citations.push({
      id: document.id,
      title: document.title,
      url: document.url,
      locator: document.locator
    });
  }
  return citations;
}

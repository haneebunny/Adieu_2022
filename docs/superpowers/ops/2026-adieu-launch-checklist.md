# Adieu 2026 배포 전 체크리스트 (운영자용)

## 1. Vercel 환경 변수

| 이름 | 값 | 비고 |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → 새 비공개 키(JSON) 내용을 한 줄로 | 신규. 대화나 저장소에 붙여 넣지 않는다 |
| `YOUTUBE_API_KEY` | Google Cloud 콘솔의 YouTube Data API v3 키 | 신규. 서버에서만 쓴다 |
| `OPENAI_API_KEY` | 기존 값 | 없어도 대체 ID로 동작 |
| `CLOUD_NAME`, `API_KEY`, `API_SECRET` | 기존 값 | 2025 뉴스 엔딩의 사진 검색에 계속 쓰임 |

## 2. Cloudinary
- [ ] 콘솔 → Settings → Upload → `adieu2024` 프리셋이 Unsigned인지 확인
- [ ] 허용 형식에 jpg, png, heic, webp가 있는지, 최대 파일 크기가 10MB 이상인지 확인
- [ ] 플랜의 이미지 최대 용량과 월 한도 확인

## 3. Firestore 규칙
- [ ] Firebase 콘솔 → Firestore → 규칙에서 **현재 규칙을 먼저 복사해 보관**
- [ ] `responses`와 `recordSecrets` 외에 운영 중인 다른 컬렉션이 없는지 확인한다. 있으면 `firestore.rules`에 그 규칙을 추가한다(없는 컬렉션은 기본적으로 차단된다)
- [ ] `npx firebase-tools deploy --only firestore:rules` 실행

## 4. YouTube 키 정리
- [ ] `src/components/unit/ending/Ending.tsx`(2025 뉴스 엔딩)에 YouTube API 키가 하드코딩되어 있고 git 기록에도 남아 있다. Google Cloud 콘솔에서 그 키에 HTTP 리퍼러 제한을 걸거나, 새 키로 교체한다
- [ ] 새 `YOUTUBE_API_KEY`는 별도 키로 만들고 YouTube Data API만 허용한다

## 5. 운영자 연락처
- [ ] `src/config/site.ts`의 `OPERATOR_CONTACT`에 연락처를 적는다(예: "인스타그램 @…")

## 6. 미리보기 배포 후 확인 (실제 휴대폰)
- [ ] 아이폰 Safari: 이름 → 처음이에요 → 질문 넘어가기 → 큰 사진(HEIC 포함) 대표 1장 + 6장 → 비밀 단어 → 제출 → 라디오
- [ ] 갤럭시 Chrome/삼성 인터넷: 같은 흐름
- [ ] 2025 결과 링크 하나로 "했어요 → 연결하기" 성공 → 엔딩에 「1년 전 오늘」 코너가 나오는지
- [ ] 2025 결과 링크를 그대로 열면 기존 뉴스 엔딩이 나오는지
- [ ] 제출 버튼을 두 번 눌러도 기록이 하나만 생기는지(Firestore `responses/draft-…` 문서 1개)
- [ ] Firestore `recordSecrets/{publicId}`에 `hash`, `salt`만 있고 비밀 단어 원문이 없는지

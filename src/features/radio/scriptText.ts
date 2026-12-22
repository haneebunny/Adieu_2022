import { isSameAnswer } from "./compareAnswers";

/** "행운인 줄 알았어"처럼 반전이 있는 답. 이런 답은 행운으로 단정하지 않는다. */
export const isTurnAnswer = (text: string) => /줄 알았|아니었|알고 보니|착각/.test(text || "");

export type Ctx = {
  text(key: string): string;
  list(key: string): string[];
  isEmpty(key: string): boolean;
  same(a: string, b: string): boolean;
  /** 적긴 했지만 "없는 것 같아", "딱히" 같은 답이다(isEmpty도 참) */
  saidNone(key: string): boolean;
  /** 2025 기록(1년 전)이 있다 */
  hasPast: boolean;
  /** 2024 기록(2년 전)이 있다 */
  hasOlder: boolean;
};

export type TextLine = {
  kind: "text";
  id: string;
  variants: string[];
  fallback?: string;
  requires?: string[];
  /** 이 줄이 읽는 답. 없으면 requires를 쓴다(AI 끼어드는 말·영상 카드 자리) */
  reads?: string[];
  /**
   * 목록 변수(답 목록, overlap 등). 항목이 2개 이상이면 listVariants(목록을 뺀 소개말)를 쓰고
   * 항목은 줄 아래 세로 목록(items)으로 보여 준다. 1개면 variants 그대로 문장 안에 읽는다.
   */
  itemsKey?: string;
  listVariants?: string[];
  when?: (c: Ctx) => boolean;
};
export type ListLine = { kind: "list"; id: string; listKey: string; labels: string[] };
/** 「고마운 사람 차트」: 아래 순위부터 한 줄씩 거꾸로 부르고 1위 앞에서 뜸을 들인다 */
export type RankLine = { kind: "rank"; id: string; listKey: string };
/** 긴 답 하나를 1~2문장씩 나눠 그대로 읽는다(소개 → 조각들 → 맺음). 9코너 「올해 알게 된 것」 */
export type ReadAloudLine = { kind: "readAloud"; id: string; key: string };
export type PlayerLine = { kind: "player"; id: string };
export type ShareLine = { kind: "share"; id: string };
export type CompareLine = { kind: "compare"; id: string };
export type ScriptLine = TextLine | ListLine | RankLine | ReadAloudLine | PlayerLine | ShareLine | CompareLine;

export type Corner = {
  id: number;
  contentKeys?: string[];
  emptyText?: string;
  when?: (c: Ctx) => boolean;
  lines: ScriptLine[];
};

const t = (id: string, variants: string[], opts: Partial<TextLine> = {}): TextLine => ({
  kind: "text",
  id,
  variants,
  ...opts,
});

export const CORNER_TITLES: Record<number, string> = {
  1: "오프닝",
  2: "행운과 최고의 순간",
  3: "안부",
  4: "신청곡",
  5: "문화 소식",
  6: "제공 · 소울푸드와 취미",
  7: "도착한 문자",
  8: "1년 전 오늘",
  9: "2027 예보",
  /** AI가 쓴 편지. 대본에는 없고, radioAi가 있으면 9코너 앞에 끼운다 */
  10: "DJ의 편지",
};

export const CORNERS: Corner[] = [
  {
    id: 1,
    lines: [
      t("1-1", [
        "한 해의 끝에서 보내 드리는 방송, Adieu FM 연말 특집입니다.",
        "주파수 맞추셨나요? 여기는 일 년에 딱 한 번 켜지는 방송, Adieu FM입니다.",
      ]),
      t("1-2", [
        "오늘 스튜디오에는 사연이 딱 한 통 도착했습니다. 보내신 분, {name} 님.",
        "오늘 방송은 한 분의 사연으로만 채웁니다. {name} 님, 듣고 계시죠?",
      ]),
      t(
        "1-3",
        [
          '{name} 님이 올해에 붙인 제목부터 읽어 드릴게요. "{answer1}".',
          '사연 첫 줄에 이렇게 적어 주셨어요. 2026년은, "{answer1}".',
        ],
        { requires: ["answer1"] }
      ),
      t(
        "1-4",
        [
          "제목만 봐도 할 얘기가 많아 보이네요. 천천히 읽어 보겠습니다.",
          "한 줄로 줄이느라 고생하셨겠어요. 나머지는 제가 풀어 드릴게요.",
        ],
        { requires: ["answer1"] }
      ),
      t("1-empty", ["올해에는 아직 제목이 없네요. 방송이 끝날 때쯤엔 하나 떠오를지도 모르죠."], {
        when: (c) => c.isEmpty("answer1"),
      }),
    ],
  },
  {
    id: 2,
    contentKeys: ["answer2", "answer3"],
    lines: [
      t(
        "2-1",
        [
          '올해 \'아, 나 운 좋았다\' 싶었던 순간으로 이걸 적어 주셨어요. "{answer2}".',
          '먼저 행운 소식입니다. 올해 {name} 님 앞으로 도착한 행운, "{answer2}".',
        ],
        { requires: ["answer2"], when: (c) => !isTurnAnswer(c.text("answer2")) }
      ),
      t("2-1-turn", ['올해 운 좋았던 순간을 여쭸더니, 이렇게 적어 주셨어요. "{answer2}"'], {
        requires: ["answer2"],
        when: (c) => isTurnAnswer(c.text("answer2")),
      }),
      t("2-2", ["이런 건 운도 운이지만, 알아본 사람이 잘한 겁니다.", "행운이 주소를 제대로 찾아갔네요."], {
        requires: ["answer2"],
        when: (c) => !isTurnAnswer(c.text("answer2")),
      }),
      t("2-2-turn", ["행운인 줄 알았던 일이 아니었다는 것도, 지나고 나서야 알 수 있죠. 그 우연은 오늘 방송에서 조용히 흘려보내겠습니다."], {
        requires: ["answer2"],
        when: (c) => isTurnAnswer(c.text("answer2")),
      }),
      t("2-empty-luck", ["행운 소식은 올해 접수된 게 없네요. 내년 몫으로 이월해 두겠습니다."], {
        when: (c) => c.isEmpty("answer2"),
      }),
      t("2-3", ["이어서 {name} 님이 직접 뽑은 올해의 명장면입니다.", "이어서 올해의 순간들, 하나씩 읽어 드립니다."], {
        requires: ["answer3"],
      }),
      { kind: "list", id: "2-4", listKey: "answer3", labels: ["하나", "둘", "셋"] },
      t(
        "2-5",
        ["적어 놓고 보니 꽤 괜찮은 한 해 아닌가요?", "이 장면들은 재방송 요청이 들어와도 이상하지 않겠어요."],
        { requires: ["answer3"] }
      ),
    ],
  },
  {
    id: 3,
    contentKeys: ["answer4", "answer5", "answer6", "answer7", "answer8", "answer9"],
    emptyText: "오늘 안부 코너는 쉬어 갑니다. 이름은 마음속으로만 불러도 되니까요.",
    lines: [
      t("3-1", [
        "이번엔 안부 전하는 시간입니다. 방송을 빌려 이름을 불러 드릴게요.",
        "이름 부르는 시간입니다. 불리신 분들은 귀가 좀 간지러우실 거예요.",
      ]),
      t(
        "3-2",
        [
          '올해 가장 자주 연락한 사람. "{answer4}". 통화 기록이 증명합니다.',
          '{name} 님의 연락처 단골, "{answer4}". 내년에도 잘 받아 주세요.',
        ],
        { requires: ["answer4"] }
      ),
      t(
        "3-3",
        [
          '올해 {name} 님을 가장 많이 바꿔 놓은 사람. "{answer5}". 본인은 모르고 계실 수도 있어요.',
          '가장 큰 영향을 준 사람으로는 "{answer5}", 이렇게 적혀 있네요. 영향력 있는 분이십니다.',
        ],
        { requires: ["answer5"] }
      ),
      t("3-3-none", ["올해 가장 큰 영향을 준 사람은 한 명 꼽기 어려우셨나 봐요. 그 자리는 {name} 님 본인으로 해 두죠."], {
        when: (c) => c.saidNone("answer5"),
      }),
      t(
        "3-4",
        [
          '올해 새로 친해진 사람, "{answer6}". 작년 이맘때엔 이렇게 가까워질 줄 몰랐겠죠.',
          '새 얼굴도 있습니다. "{answer6}". 반갑습니다, 앞으로도 잘 부탁드려요.',
        ],
        { requires: ["answer6"] }
      ),
      t("3-4-none", ["올해 새로 친해진 사람은 없었다고 하네요. 새 얼굴은 내년 몫으로 남겨 두죠."], {
        when: (c) => c.saidNone("answer6"),
      }),
      t(
        "3-5",
        [
          '생각지도 못한 관심을 보내 준 사람, "{answer7}". 예고 없는 다정함이 제일 오래 남죠.',
          '깜짝 등장 부문입니다. "{answer7}". {name} 님이 꽤 놀라셨던 모양이에요.',
        ],
        { requires: ["answer7"] }
      ),
      t("3-5-none", ["생각지도 못한 관심은 올해는 조용했나 봐요. 그런 해도 있죠."], {
        when: (c) => c.saidNone("answer7"),
      }),
      t(
        "3-6",
        [
          '그리고 연락하고 싶었지만 못 한 사람. "{answer8}". 이 이름은 조용히 한 번만 불러 두겠습니다.',
          '마음에 남은 이름도 하나 있네요. "{answer8}". 안부는 전파에 실어 둘게요.',
        ],
        { requires: ["answer8"] }
      ),
      t("3-6-none", ["연락하고 싶었는데 못 한 사람은 없다고 하셨어요. 마음에 걸린 이름 없이 한 해를 닫는 것도 복이죠."], {
        when: (c) => c.saidNone("answer8"),
      }),
      { kind: "rank", id: "3-7", listKey: "answer9" },
    ],
  },
  {
    id: 4,
    contentKeys: ["answer10", "answer11"],
    emptyText: "오늘은 신청곡이 없어서 잠깐 조용히 가겠습니다. 이런 날도 있어야죠.",
    lines: [
      t("4-1", ["말이 길었죠. 노래 한 곡 듣고 가겠습니다.", "라디오에 음악이 빠질 수 없죠. 신청곡 받겠습니다."]),
      t(
        "4-2",
        [
          '{name} 님이 올해 가장 많이 들은 노래입니다. "{answer10}".',
          '올해 {name} 님 귀에 가장 오래 머문 곡, "{answer10}".',
        ],
        { requires: ["answer10"] }
      ),
      t("4-3", ["이 정도로 들으셨으면 가수분도 눈치채셨을 거예요.", "몇 번 들으셨는지는 묻지 않겠습니다."], {
        requires: ["answer10"],
      }),
      { kind: "player", id: "4-player" },
      t(
        "4-4",
        [
          "함께 신청해 주신 곡도 소개합니다. {answer11|나열}.",
          "올해의 플레이리스트에는 이런 곡도 있었습니다. {answer11|나열}.",
        ],
        {
          requires: ["answer11"],
          itemsKey: "answer11",
          listVariants: ["함께 신청해 주신 곡도 소개합니다.", "올해의 플레이리스트에는 이런 곡들도 있었습니다."],
        }
      ),
      t(
        "4-5",
        ["선곡 좋네요. 제 플레이리스트에 슬쩍 담아 갑니다.", "이 목록만 봐도 {name} 님의 일 년이 대충 들리는 것 같아요."],
        { requires: ["answer11"] }
      ),
    ],
  },
  {
    id: 5,
    contentKeys: ["answer12", "answer13", "answer15", "answer17"],
    emptyText: "올해는 보고 읽는 것보다 사느라 바쁘셨군요. 그것도 좋은 한 해입니다.",
    lines: [
      t("5-1", ["이어서 문화 소식입니다. 올해 {name} 님이 보고 읽은 것들이에요.", "다음은 '올해 뭐 봤어요' 코너입니다."]),
      t(
        "5-2",
        [
          '올해 가장 좋았던 영상은 "{answer12}". 저도 방송 끝나고 찾아보겠습니다.',
          '가장 좋았던 영상, "{answer12}". 추천으로 접수할게요.',
        ],
        { requires: ["answer12"], when: (c) => !c.same("answer12", "answer13") }
      ),
      t(
        "5-3",
        [
          '가장 큰 영향을 준 영상은 "{answer13}". 보기 전과 후가 달라지셨다는 얘기네요.',
          '영향받은 영상으로는 "{answer13}". 영상 하나가 사람을 움직이기도 하죠.',
        ],
        { requires: ["answer13"], when: (c) => !c.same("answer12", "answer13") }
      ),
      t("5-23", ['가장 좋았던 영상도, 가장 큰 영향을 준 영상도 "{answer12}". 2관왕입니다.'], {
        reads: ["answer12", "answer13"],
        when: (c) => c.same("answer12", "answer13"),
      }),
      t(
        "5-4",
        [
          "올해의 책 자리는 {answer15|이가} 차지했습니다. 끝까지 읽으신 것만으로 박수 드려요.",
          '올해의 책, "{answer15}". 저도 대출 예약 걸어 두겠습니다.',
        ],
        { requires: ["answer15"] }
      ),
      t(
        "5-5",
        [
          "영화는 {answer17|을를} 꼽아 주셨어요. 같이 볼 사람 구하시면 저도 손 들게요.",
          '올해의 영화, "{answer17}". 팝콘은 제가 살게요.',
        ],
        { requires: ["answer17"] }
      ),
    ],
  },
  {
    id: 6,
    lines: [
      t(
        "6-1",
        [
          '잠깐, 전하는 말씀입니다. 오늘 방송은 {name} 님의 소울푸드, "{answer19}"의 제공으로 보내 드립니다.',
          '이 방송은 올해 {name} 님을 먹여 살린 "{answer19}"의 협찬으로 함께합니다.',
        ],
        { requires: ["answer19"] }
      ),
      t(
        "6-2",
        ['방금 작가님이 쪽지를 넣었는데요. "사줘"라고만 적혀 있네요.', "읽기만 했는데 배가 고파집니다. 방송 끝나고 먹으러 갑니다."],
        { requires: ["answer19"] }
      ),
      t("6-empty-food", ["오늘 방송은 제공 없이, {name} 님의 일 년만으로 보내 드립니다."], {
        when: (c) => c.isEmpty("answer19"),
      }),
      t(
        "6-3",
        [
          '올해의 취미는 "{answer21}". 꾸준히 하신 걸 보니 진심이셨군요.',
          '올해 {name} 님의 시간을 가장 많이 가져간 취미, "{answer21}".',
        ],
        { requires: ["answer21"], when: (c) => !c.same("answer21", "answer22") }
      ),
      t(
        "6-4",
        [
          '새로 시작한 것도 있습니다. "{answer22}". 시작이 제일 어려운데 그걸 하셨네요.',
          '신규 취미 소식, "{answer22}". 저도 가취… 아니, 같이 해도 될까요?',
        ],
        { requires: ["answer22"], when: (c) => !c.same("answer21", "answer22") }
      ),
      t("6-34", ['올해 시작해서 올해의 취미까지 된 "{answer21}". 초고속 승진입니다.'], {
        reads: ["answer21", "answer22"],
        when: (c) => c.same("answer21", "answer22"),
      }),
      t("6-empty-hobby", ["취미 칸은 비어 있네요. 쉬는 것도 취미로 쳐 드리겠습니다."], {
        when: (c) => c.isEmpty("answer21") && c.isEmpty("answer22"),
      }),
    ],
  },
  {
    id: 7,
    lines: [
      t(
        "7-1",
        [
          '방송 중에 문자가 한 통 도착했습니다. 올해 {name} 님이 들었던 말이라고 해요. "{answer20}".',
          '여기서 문자 한 통 읽어 드립니다. 올해 누군가 {name} 님에게 건넨 말입니다. "{answer20}".',
        ],
        { requires: ["answer20"] }
      ),
      t(
        "7-2",
        ["좋은 말은 유통기한이 없으니까, 내년에도 꺼내 들으세요.", "들을 땐 민망하셨을 수도 있지만, 맞는 말이니까 그냥 받으세요."],
        { requires: ["answer20"] }
      ),
      t("7-empty", ["문자함이 조용하네요. 그럼 제가 한 통 보내겠습니다. 올해 여기까지 오느라 수고 많았어요."], {
        when: (c) => c.isEmpty("answer20"),
      }),
    ],
  },
  {
    id: 8,
    when: (c) => c.hasPast || c.hasOlder,
    lines: [
      t(
        "8-1",
        [
          "자료실에서 테이프를 하나 찾았습니다. 작년 이맘때 {name} 님이 남긴 기록이에요.",
          "이번엔 시간을 일 년만 돌려 보겠습니다. 2025년의 {name} 님, 나와 주세요.",
        ],
        { when: (c) => c.hasPast }
      ),
      t(
        "8-1-older",
        [
          "이번엔 시간을 이 년만 돌려 보겠습니다. 2024년의 {name} 님, 나와 주세요.",
          "자료실 맨 안쪽 칸에서 테이프를 하나 찾았습니다. 2024년 겨울, {name} 님이 남긴 기록이에요.",
        ],
        { when: (c) => !c.hasPast }
      ),
      { kind: "compare", id: "8-2" },
      t(
        "8-3",
        [
          "일 년 전의 {name} 님, 출연 감사합니다. 내년에 또 모실게요.",
          "테이프는 다시 자료실에 넣어 두겠습니다. 내년에는 올해 것이 그 옆에 놓이겠죠.",
        ],
        { when: (c) => !c.hasOlder }
      ),
      t(
        "8-3-both",
        [
          "일 년 전, 이 년 전의 {name} 님, 두 분 모두 출연 감사합니다. 내년엔 한 분 더 모실게요.",
          "테이프 두 개는 나란히 자료실에 넣어 두겠습니다. 내년에는 올해 것이 그 옆에 놓이겠죠.",
        ],
        { when: (c) => c.hasPast && c.hasOlder }
      ),
      t(
        "8-3-older",
        [
          "이 년 전의 {name} 님, 오랜만의 출연 감사합니다. 내년에 또 모실게요.",
          "테이프는 다시 자료실에 넣어 두겠습니다. 내년에는 올해 것이 그 옆에 놓이겠죠.",
        ],
        { when: (c) => !c.hasPast && c.hasOlder }
      ),
    ],
  },
  {
    id: 9,
    lines: [
      t("9-1", ["끝으로 2027년 예보입니다.", "마치기 전에 내년 날씨 전해 드립니다. 기상청과는 무관합니다."]),
      t(
        "9-2",
        [
          "1월 1일 아침에는 {answer14|이가} 가장 먼저 흐르겠습니다.",
          '새해 첫 곡 예보, "{answer14}". 재생 버튼 누를 손가락만 준비하시면 됩니다.',
        ],
        { requires: ["answer14"] }
      ),
      t("9-3", ["책장 쪽에는 {answer16|이가} 대기 중입니다.", '읽을 책 예보, "{answer16}". 첫 장 넘길 확률 높음.'], {
        requires: ["answer16"],
      }),
      t(
        "9-4",
        ["극장 쪽으로는 {answer18|이가} 다가오고 있고요.", '보고 싶은 영화, "{answer18}". 예매 전선이 북상 중입니다.'],
        { requires: ["answer18"] }
      ),
      t(
        "9-5",
        [
          '그리고 곳에 따라 도전이 있겠습니다. "{answer23}". 재미로 하는 거니까 우산은 필요 없습니다.',
          '도전 소식, "{answer23}". 성공 확률은 발표하지 않겠습니다. 해 보는 게 중요하니까요.',
        ],
        { requires: ["answer23"] }
      ),
      t("9-empty", ["내년 예보는 '아직 모름'입니다. 사실 그게 제일 정확한 예보죠."], {
        when: (c) => ["answer14", "answer16", "answer18", "answer23"].every((k) => c.isEmpty(k)),
      }),
      t(
        "9-6",
        [
          "지금 읽어 드린 예보가 맞았는지는 내년 이맘때 확인하겠습니다. 그때 다시 들려주세요.",
          "내년 「1년 전 오늘」에는 오늘 이 방송이 나갑니다. 그때 같이 들어요.",
        ],
        { when: (c) => c.hasPast || c.hasOlder }
      ),
      t(
        "9-7",
        [
          "올해도 사연 보내 주셔서 고맙습니다. 두 번째로 받는 사연이라 더 반가웠어요.",
          "작년에 이어 올해도 와 주셨네요. 단골 청취자 자리, 비워 두겠습니다.",
        ],
        { when: (c) => c.hasPast && !c.hasOlder }
      ),
      t(
        "9-7-three",
        [
          "2024년, 2025년, 그리고 올해까지. 세 번째 사연이에요. 이쯤 되면 고정 출연이십니다.",
          "삼 년째 사연을 보내 주셨네요. 단골 청취자 자리에 이름표 붙여 두겠습니다.",
        ],
        { when: (c) => c.hasPast && c.hasOlder }
      ),
      t(
        "9-7-older",
        [
          "2024년에 이어 올해도 사연 보내 주셨네요. 오랜만이라 더 반가웠어요.",
          "이 년 만에 다시 와 주셨네요. 자리는 그대로 비워 뒀습니다.",
        ],
        { when: (c) => !c.hasPast && c.hasOlder }
      ),
      t(
        "9-6-first",
        ["오늘이 {name} 님의 첫 방송이었습니다. 이 기록은 자료실에 잘 넣어 둘게요.", "첫 사연 잘 받았습니다. 처음인데 꽤 잘하시던데요."],
        { when: (c) => !c.hasPast && !c.hasOlder }
      ),
      t(
        "9-7-first",
        [
          "내년 이맘때 다시 오시면 「1년 전 오늘」 코너에서 오늘의 {name} 님을 틀어 드리겠습니다.",
          "내년에 다시 오시면 코너가 하나 더 열립니다. 오늘 한 말을 일 년 뒤의 {name} 님이 듣게 될 거예요.",
        ],
        { when: (c) => !c.hasPast && !c.hasOlder }
      ),
      t(
        "9-7-first-b",
        ["방금 읽은 예보가 맞았는지도 그때 같이 확인하죠.", "내년 계획은 지켜도 좋고 안 지켜도 좋습니다. 어느 쪽이든 들려만 주세요."],
        { when: (c) => !c.hasPast && !c.hasOlder }
      ),
      { kind: "readAloud", id: "9-learn", key: "answer24" },
      t("9-8", [
        "지금까지 Adieu FM이었습니다. {name} 님, 2026년 수고 많으셨습니다.",
        "2026년 방송은 여기까지입니다. {name} 님, 안녕히, 그리고 내년에 또.",
      ]),
      { kind: "share", id: "9-share" },
    ],
  },
];

/** 「고마운 사람 차트」 문구. 사람에 대해 답에 없는 말은 하지 않는다. */
export const THANKS = {
  /** 이름이 하나뿐이면 차트 없이 한 줄 */
  single: [
    '마지막으로 고마운 사람, "{answer9}". {name} 님을 대신해 인사드립니다. 고맙습니다.',
    '고마운 사람으로 "{answer9}", 이렇게 적어 주셨어요. 고맙다는 말은 본인이 직접 하셔도 좋습니다.',
  ],
  intro: [
    "이번엔 {name} 님이 뽑은 올해의 고마운 사람 차트입니다. {count}위부터 거꾸로 올라갑니다.",
    "이어서 고마운 사람 차트, 카운트다운으로 갑니다. {count}위부터 부를게요.",
  ],
  /** 순위 옆 짧은 말. 순위마다 맞는 것만 고른다 */
  asides: {
    4: ["한 계단만 더 올라가면 시상대입니다."],
    3: ["시상대 입성입니다. 동메달 걸어 드릴게요."],
    2: ["1위와는 종이 한 장 차이예요."],
    any: ["차트에 이름이 오른 것만으로도 대단한 일이죠.", "이 이름에서 박수가 조금 길어집니다.", "고마운 마음엔 원래 등수가 없지만, 방송이니까요."],
  } as Record<string, string[]>,
  drumroll: ["그리고… 대망의 1위는!", "이제 한 자리 남았습니다. 대망의 1위는!"],
  first: ["축하드립니다. 올해 {name} 님이 가장 먼저 떠올린 고마운 이름입니다.", "축하드립니다. 올해 {name} 님의 고마운 사람 1위입니다."],
  outro: ["고맙다는 말은 오늘 밤 직접 전해 보셔도 좋겠습니다.", "차트는 여기까지입니다. 이 이름들, 내년에도 자주 불러 주세요."],
};

/** 「올해 알게 된 것」(answer24) 앞뒤 말 */
export const LEARN = {
  lead: "끝으로, {name} 님이 올해 알게 된 것입니다.",
  close: "이 문장은 내년 이맘때 다시 꺼내 읽어 드리겠습니다.",
};

/** 「1년 전 오늘」 비교 문장. 대본 파일의 조건별 표를 따른다. */
export function pastComparisonLines(c: Ctx): TextLine[] {
  const lines: TextLine[] = [];

  if (!c.isEmpty("past.answer1")) {
    if (c.same("past.answer1", "answer1"))
      lines.push(t("8-word-same", ['작년의 한 마디도, 올해의 한 마디도 "{answer1}". 한결같으시네요. 2년 연속 수상입니다.']));
    else if (!c.isEmpty("answer1"))
      lines.push(t("8-word-diff", ['작년의 한 마디는 "{past.answer1}", 올해는 "{answer1}". 일 년 사이에 제목이 바뀌었습니다.']));
    else lines.push(t("8-word-past", ['작년의 한 마디, "{past.answer1}". 올해 제목은 아직 고르는 중이시군요.']));
  }

  if (!c.isEmpty("past.answer14")) {
    const firstSong = c.text("past.answer14");
    if (c.same("past.answer14", "answer10"))
      lines.push(
        t("8-song-same10", [
          '작년에 \'내년 첫 곡\'으로 골랐던 "{past.answer14}". 올해 가장 많이 들은 노래가 됐습니다. 예언 적중이에요.',
        ])
      );
    else if (c.list("answer11").some((song) => isSameAnswer(firstSong, song)))
      lines.push(
        t("8-song-same11", [
          '작년에 \'내년 첫 곡\'으로 골랐던 "{past.answer14}". 올해의 노래 목록에 그대로 있네요. 약속 지키셨습니다.',
        ])
      );
    else if (!c.isEmpty("answer10"))
      lines.push(
        t("8-song-diff", [
          '작년에 올해의 첫 곡으로 예약해 둔 "{past.answer14}". 1월 1일에 정말 들으셨나요? 올해는 "{answer10}" 쪽으로 마음이 갔네요.',
        ])
      );
    else
      lines.push(
        t("8-song-past", ['작년에 올해의 첫 곡으로 예약해 둔 "{past.answer14}". 정말 들으셨나요? 대답은 안 하셔도 됩니다.'])
      );
  }

  if (c.list("past.answer11").length > 0) {
    if (c.list("overlap").length > 0)
      lines.push(
        t("8-top3-same", ["작년에도 올해도 목록에 있는 곡이 있습니다. {overlap|나열}. 2년째 자리 지키는 중이에요."], {
          itemsKey: "overlap",
          listVariants: ["작년에도 올해도 목록에 있는 곡들입니다. 2년째 자리 지키는 중이에요."],
        })
      );
    else if (c.list("answer11").length > 0)
      lines.push(
        t("8-top3-diff", ["작년의 노래 목록은 {past.answer11|나열}. 올해는 싹 바뀌었네요. 귀가 부지런하셨습니다."], {
          itemsKey: "past.answer11",
          listVariants: ["작년의 노래 목록입니다. 올해는 싹 바뀌었네요. 귀가 부지런하셨습니다."],
        })
      );
    else
      lines.push(
        t("8-top3-past", ["작년에 즐겨 들은 곡입니다. {past.answer11|나열}. 오랜만에 한 번 틀어 보시는 건 어때요?"], {
          itemsKey: "past.answer11",
          listVariants: ["작년에 즐겨 들은 곡들입니다. 오랜만에 한 번 틀어 보시는 건 어때요?"],
        })
      );
  }

  if (!c.isEmpty("past.answer16")) {
    if (c.same("past.answer16", "answer15"))
      lines.push(t("8-book-same", ['작년에 읽겠다던 "{past.answer16}", 올해의 책이 됐습니다. 말한 대로 하는 분이시군요.']));
    else if (!c.isEmpty("answer15"))
      lines.push(
        t("8-book-diff", ['작년에 읽겠다고 한 "{past.answer16}". 읽으셨나요? 올해의 책 자리에는 {answer15|이가} 앉아 있네요.'], {
          fallback: '작년에 읽겠다고 한 "{past.answer16}". 읽으셨나요? 올해의 책은 "{answer15}" 쪽이네요.',
        })
      );
    else
      lines.push(
        t("8-book-past", ['작년에 읽겠다고 한 "{past.answer16}". 읽으셨나요? 책은 어디 안 가니까 천천히 하세요.'])
      );
  } else if (!c.isEmpty("answer15")) {
    lines.push(t("8-book-new", ['작년 계획에는 없던 "{answer15}", 올해의 책이 됐네요. 좋은 책은 원래 예고 없이 옵니다.']));
  }

  if (!c.isEmpty("past.answer18")) {
    if (c.same("past.answer18", "answer17"))
      lines.push(t("8-movie-same", ['작년에 보고 싶다던 "{past.answer18}", 올해의 영화가 됐습니다. 기다린 보람이 있었네요.']));
    else if (!c.isEmpty("answer17"))
      lines.push(
        t("8-movie-diff", ['작년에 보고 싶다고 한 "{past.answer18}". 보셨나요? 올해의 영화는 "{answer17}" 쪽이네요.'])
      );
    else
      lines.push(
        t("8-movie-past", ['작년에 보고 싶다고 한 "{past.answer18}". 보셨나요? 아직이라면 이번 주말 어떠세요.'])
      );
  } else if (!c.isEmpty("answer17")) {
    lines.push(t("8-movie-new", ['작년 예고편에는 없던 "{answer17}", 올해의 영화가 됐습니다.']));
  }

  if (!c.isEmpty("past.answer19")) {
    if (c.same("past.answer19", "answer19"))
      lines.push(t("8-food-same", ['작년에도 "{answer19}", 올해도 "{answer19}". 변함없는 입맛, 존중합니다.']));
    else if (!c.isEmpty("answer19"))
      lines.push(
        t("8-food-diff", ['작년의 소울푸드는 "{past.answer19}", 올해는 "{answer19}". 입맛에도 새 시즌이 왔네요.'])
      );
    else lines.push(t("8-food-past", ['작년의 소울푸드, "{past.answer19}". 요즘도 드시죠?']));
  }

  if (!c.isEmpty("past.answer23")) {
    if (c.same("past.answer23", "answer21") || c.same("past.answer23", "answer22"))
      lines.push(
        t("8-dare-same", [
          '작년에 \'내년엔 해 봐야지\' 했던 "{past.answer23}". 올해 취미 칸에 그대로 적혀 있습니다. 이건 박수 받으셔야 해요.',
        ])
      );
    else if (!c.isEmpty("hobby"))
      lines.push(
        t("8-dare-diff", [
          '작년에 도전해 보겠다던 "{past.answer23}". 어떻게 됐나요? 올해는 "{hobby}"에 시간을 쓰셨네요. 그것도 도전입니다.',
        ])
      );
    else
      lines.push(
        t("8-dare-past", ['작년에 도전해 보겠다던 "{past.answer23}". 어떻게 됐나요? 못 했어도 괜찮아요. 재미로 적은 거였잖아요.'])
      );
  }

  return lines;
}

/** 「1년 전 오늘」의 "2년 전" 줄. 2024 기록은 2025와 문항 체계가 같다(answer1 한 마디, answer14 내년 첫 곡, answer19 소울푸드). */
export function olderComparisonLines(c: Ctx): TextLine[] {
  if (!c.hasOlder) return [];
  const lines: TextLine[] = [];

  if (!c.isEmpty("older.answer1")) {
    if (c.same("older.answer1", "answer1"))
      lines.push(t("8-old-word-same", ['2년 전에도 한 마디는 "{answer1}". 두 해를 돌아 같은 제목으로 오셨네요. 이건 거의 가훈입니다.']));
    else
      lines.push(
        t("8-old-word", [
          '2년 전 {name} 님의 한 마디는 "{older.answer1}". 지금 들으니 어떠세요?',
          '2024년의 한 마디는 "{older.answer1}". 그때의 {name} 님은 이렇게 한 해를 묶으셨어요.',
        ])
      );
  }

  if (!c.isEmpty("older.answer14")) {
    const reserved = c.text("older.answer14");
    if (c.same("older.answer14", "answer10") || c.list("answer11").some((song) => isSameAnswer(reserved, song)))
      lines.push(
        t("8-old-song-still", ['2년 전에 첫 곡으로 예약해 둔 "{older.answer14}". 올해 노래 목록에도 아직 있네요. 오래 가는 노래입니다.'])
      );
    else
      lines.push(
        t("8-old-song", [
          '2년 전 {name} 님이 새해 첫 곡으로 예약해 둔 노래, "{older.answer14}". 이 곡, 아직 플레이리스트에 있나요?',
          '2024년 겨울에 찜해 둔 새해 첫 곡은 "{older.answer14}". 오랜만에 한 번 틀어 보셔도 좋겠어요.',
        ])
      );
  }

  if (!c.isEmpty("older.answer19")) {
    if (c.same("older.answer19", "answer19"))
      lines.push(t("8-old-food-same", ['2년 전 소울푸드도 "{answer19}". 이 정도면 평생 계약입니다.']));
    else
      lines.push(t("8-old-food", ['2년 전 소울푸드는 "{older.answer19}". 요즘도 가끔 생각나시죠?']));
  }

  return lines;
}

/** 8코너 비교 줄 전체: 2025 비교 뒤에 2년 전 줄을 붙인다. */
export function comparisonLines(c: Ctx): TextLine[] {
  return (c.hasPast ? pastComparisonLines(c) : []).concat(olderComparisonLines(c));
}

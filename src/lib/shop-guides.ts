// Editorial content, not generated product descriptions. A guide remains useful
// even when none of its product candidates has been reviewed yet.
import { chosenProduct, type ShopItem, type StoredRow } from "./shop";

type Section = { title: string; body: string; check: string; itemIds: readonly string[] };
type Guide = { slug: string; title: string; summary: string; context: "korea" | "history"; label: string; sections: readonly Section[] };
export const SHOP_GUIDES: readonly Guide[] = [
  {
    slug: "winter-family-outing", context: "korea", label: "아이랑 겨울축제 준비물",
    title: "아이랑 겨울축제 준비물: 얼음낚시·눈썰매 체크리스트",
    summary: "아이와 겨울축제에 갈 때 옷을 두껍게 입히는 것보다, 젖었을 때 바로 갈아 입힐 수 있게 챙기는 편이 실용적이에요. 현장에서 빌릴 수 있는 장비부터 확인하고, 집에 있는 방한용품으로 짐을 줄여보세요.",
    sections: [
      { title: "눈과 물에 닿는 손부터: 장갑과 여벌", body: "눈을 만지거나 낚싯대를 잡을 때는 손목을 조일 수 있는 장갑이 편해요. 손 크기에 맞는지, 아이가 스스로 끼고 벗을 수 있는지 집에서 먼저 확인하세요.", check: "장갑과 여벌 한 켤레, 젖은 장갑을 넣을 별도 봉투", itemIds: ["kids-waterproof-ski-gloves", "wet-gear-zip-pouch"] },
      { title: "부츠가 있어도 마른 양말을 한 켤레 더", body: "방수 범위와 안감 두께를 따로 확인하세요. 두꺼운 양말까지 신었을 때 발가락이 움직이고 뒤꿈치가 쉽게 들리지 않는지 보는 게 좋아요. 새 부츠를 사기 전에 집에 있는 신발과 양말 조합부터 확인해 보세요.", check: "방한 부츠 또는 운동화 대안, 긴 여벌 양말, 신발에 눈이 들어오는지 확인", itemIds: ["kids-insulated-winter-boots", "kids-winter-long-socks"] },
      { title: "따뜻한 물과 쉬었다 갈 장소", body: "마시기 편한 온도의 물과 한 손으로 꺼낼 간식을 따로 담으세요. 아이가 지치면 일정을 줄일 수 있도록 실내 쉼터·화장실 위치도 출발 전에 확인해 두면 좋아요.", check: "잠금형 보온병, 작은 간식통, 주최 측의 장비 대여·입장 안내", itemIds: ["lockable-stainless-thermos", "compact-snack-box"] },
    ],
  },
  {
    slug: "church-history-reading-kit", context: "history", label: "아이와 교회사 읽기",
    title: "아이와 교회사 읽기: 나라별 연표를 활용하는 15분 활동",
    summary: "연도를 외우기보다 한 나라와 사건 하나를 고르세요. 지도로 장소를 찾고, 짧게 읽고, 자기 말로 바꿔보는 순서예요. 첫날은 종이와 연필만으로도 충분해요.",
    sections: [
      { title: "5분: 지도에서 나라 하나 찾기", body: "세계 개신교 연표에서 나라를 하나 골라요. 아이가 여행이나 음식으로 들어봤던 나라면 시작하기 쉬워요. 대륙과 주변 나라를 짚고, 사건이 일어난 곳을 함께 표시해 보세요.", check: "인쇄 지도 한 장 또는 화면 공유. 지명은 둘 이상 외우지 않아도 돼요.", itemIds: ["world-map-learning-poster"] },
      { title: "5분: 사건 한 줄, 질문 하나", body: "연표에서 사건 하나를 읽은 뒤 ‘누가, 어디서, 무슨 일을 했지?’ 중 하나만 물어봐요. 낯선 용어가 나오면 바로 설명을 길게 하기보다, 아이가 궁금해한 표현 하나만 풀어주세요.", check: "읽은 사건과 더 알아볼 질문을 노트에 한 줄씩", itemIds: ["church-history-reading-notebook"] },
      { title: "5분: 어제 이야기와 오늘 이야기를 잇기", body: "종이 두 장에 사건이나 장면을 그려 앞뒤로 놓아봐요. 한 번에 순서를 고르기 어려우면 그림이나 손짓으로 하나를 가리키는 방식도 괜찮아요.", check: "무지 카드 두 장 또는 잘라 쓸 종이, 연필", itemIds: ["blank-timeline-index-cards"] },
    ],
  },
];
export const guidePath = (slug: string) => `/community/shop/guides/${slug}`;
export const shopGuide = (slug: string) => SHOP_GUIDES.find((guide) => guide.slug === slug);
export const surfaceGuide = (context: Guide["context"]) => SHOP_GUIDES.find((guide) => guide.context === context);

/** Editorial surfaces never show the auto-selected first hit or an unpublished candidate. */
export function reviewedGuidePicks(ids: readonly string[], items: ShopItem[], rows: Record<string, StoredRow>, limit = 1) {
  return [...new Set(ids)].flatMap((id) => {
    const item = items.find((candidate) => candidate.id === id && candidate.status === "published");
    const row = rows[id];
    const product = row?.pinned_product_id ? chosenProduct(row) : null;
    return item && product ? [{ item, product }] : [];
  }).slice(0, limit);
}
export function productGuide(id: string) {
  for (const guide of SHOP_GUIDES) {
    const section = guide.sections.find((entry) => entry.itemIds.includes(id));
    if (section) return { guide, section };
  }
  return null;
}
export const guideItemPath = (id: string) => `/community/shop/items/${id}`;

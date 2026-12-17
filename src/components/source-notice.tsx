"use client";
import type { CountryCode } from "@/lib/countries";
import { useTranslations } from "./language-provider";

// Country-level data attribution under the event list (ODbL requires it for Paris; the
// DATA.GOV.HK terms ask to credit the Government, the data owner and DATA.GOV.HK).
export function SourceNotice({ country }: { country: CountryCode }) {
  const { t } = useTranslations();
  if (country === "fr") return <p className="source-notice">
    {t("행사 정보는 파리시 ‘Que faire à Paris’ 공개데이터(ODbL)를 사용합니다. 행사 내용은 프랑스어 원문입니다.")}{" "}
    <a href="https://opendata.paris.fr/explore/dataset/que-faire-a-paris-/" target="_blank" rel="noopener noreferrer">{t("파리시 행사 정보")} ↗</a>
    {" · "}<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>
  </p>;
  if (country === "hk") return <p className="source-notice">
    {t("홍콩 행사 정보는 홍콩 정부 레저문화서비스부(LCSD)가 DATA.GOV.HK에 공개한 문화 프로그램 자료를 사용합니다. 행사 내용은 영어·중국어 원문입니다.")}{" "}
    <a href="https://data.gov.hk/en-data/dataset/hk-lcsd-event-event-cultural" target="_blank" rel="noopener noreferrer">DATA.GOV.HK ↗</a>
    {" · "}<a href="https://data.gov.hk/en/terms-and-conditions" target="_blank" rel="noopener noreferrer">{t("이용 조건")}</a>
  </p>;
  return null;
}

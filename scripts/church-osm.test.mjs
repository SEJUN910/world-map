import { test } from "node:test";
import assert from "node:assert/strict";
import { churchFamily, churchAddress, churchRow, churchRows, churchSql, geoAddress, overpassQuery } from "./church-osm-lib.mjs";

const place = (tags, extra = {}) => ({ type: "node", id: extra.id ?? 1, lat: 37.5, lon: 127, tags: { amenity: "place_of_worship", religion: "christian", ...tags }, ...extra });

test("church family: Protestant kept with its family, other traditions left out", () => {
  assert.equal(churchFamily({ religion: "christian", denomination: "presbyterian", name: "새문안교회" }), "presbyterian");
  assert.equal(churchFamily({ religion: "christian", denomination: "methodist" }), "methodist");
  assert.equal(churchFamily({ religion: "christian", denomination: "assemblies_of_god" }), "pentecostal");
  assert.equal(churchFamily({ religion: "christian", denomination: "catholic", name: "명동성당" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "roman_catholic" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "jehovahs_witness" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "seventh_day_adventist" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "something_new" }), false);
  assert.equal(churchFamily({ religion: "buddhist", name: "교회" }), false);
  // Untagged: by name.
  assert.equal(churchFamily({ religion: "christian", name: "주님의교회" }), null);
  assert.equal(churchFamily({ religion: "christian", name: "천주교 법동성당" }), false);
  assert.equal(churchFamily({ religion: "christian", name: "왕국회관" }), false);
  assert.equal(churchFamily({ religion: "christian", name: "광림감리교회" }), "methodist");
  assert.equal(churchFamily({ religion: "christian", name: "여의도순복음교회" }), "pentecostal");
  assert.equal(churchFamily({ religion: "christian", name: "台北天主堂" }), false);
  assert.equal(churchFamily({ religion: "christian", name: "台灣基督長老教會 雙連教會" }), "presbyterian");
  assert.equal(churchFamily({ religion: "christian", name: "Cathédrale Notre-Dame" }), false);
  // A generic "protestant" tag with a Catholic name is not trusted.
  assert.equal(churchFamily({ religion: "christian", denomination: "protestant", name: "성 요셉 성당" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "protestant", name: "Temple protestant" }), null);
  // Strong signs win over a Protestant tag; an Anglican "성당" stays.
  assert.equal(churchFamily({ religion: "christian", denomination: "presbyterian", name: "耶穌聖心堂" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "protestant", name: "基督教臨安息日會" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "evangelical", name: "Église Néo Apostolique" }), false);
  assert.equal(churchFamily({ religion: "christian", denomination: "anglican", name: "대한성공회 서울주교좌성당" }), "anglican");
  assert.equal(churchFamily({ religion: "christian", name: "永福聖媽宮" }), false);
  assert.equal(churchFamily({ religion: "christian", name: "北投聖高隆邦堂" }), false);
  assert.equal(churchFamily({ religion: "christian", name: "Temple Saint-Étienne" }), null);
  // Groups Korean denominations call heretical, and Adventist 삼육 places, even when tagged Protestant.
  for (const name of ["하나님의교회 세계복음선교협회", "하나남의교회 세계복음선교협회", "신천지예수교 증거장막성전", "기쁜소식 동서울교회", "대한예수교침례회 순천교회", "통일교 평택교회", "천부교 신앙촌", "삼육수양원교회", "여호와의증인"])
    assert.equal(churchFamily({ religion: "christian", denomination: "protestant", name }), false, name);
  for (const name of ["台北市召會第74聚會所", "基督徒聚會所", "真耶穌教會清泉教會"])
    assert.equal(churchFamily({ religion: "christian", denomination: "protestant", name }), false, name);
  assert.equal(churchFamily({ religion: "christian", denomination: "pentecostal", name: "台北市中心神召會" }), "pentecostal");
  // Ordinary names that share words stay.
  assert.equal(churchFamily({ religion: "christian", name: "여호와이레교회" }), null);
  assert.equal(churchFamily({ religion: "christian", denomination: "baptist", name: "기독교한국침례회 수원중앙침례교회" }), "baptist");
  assert.equal(churchFamily({ religion: "christian", denomination: "pentecostal", name: "예수교대한하나님의성회 순복음교회" }), "pentecostal");
  // Object keys are not denominations.
  assert.equal(churchFamily({ religion: "christian", denomination: "constructor" }), false);
});

test("church address in each country's order", () => {
  assert.equal(churchAddress({ "addr:full": "서울특별시 종로구 새문안로 79" }, "kr"), "서울특별시 종로구 새문안로 79");
  assert.equal(churchAddress({ "addr:city": "서울특별시", "addr:district": "중구", "addr:street": "세종대로", "addr:housenumber": "1" }, "kr"), "서울특별시 중구 세종대로 1");
  assert.equal(churchAddress({ "addr:housenumber": "4", "addr:street": "Rue de l'Oratoire", "addr:postcode": "75001", "addr:city": "Paris" }, "fr"), "4 Rue de l'Oratoire, 75001 Paris");
  assert.equal(churchAddress({}, "kr"), null);
});

test("church row: name, position, website and ids", () => {
  const row = churchRow(place({ name: "Church", "name:ko": "새교회", denomination: "baptist", website: "example.org/church", phone: "02-1234-5678" }, { id: 42 }), "kr", "서울특별시");
  assert.deepEqual(row, { country_code: "kr", name: "새교회", denomination: "baptist", latitude: 37.5, longitude: 127, address: null, region: "서울특별시", district: null, website: "https://example.org/church", phone: "02-1234-5678", service_times: null, source: "osm", source_id: "node/42" });
  assert.equal(churchRow(place({}), "kr"), null, "no name");
  assert.equal(churchRow(place({ name: "삼구유통광장마트;대성당" }), "kr"), null, "joined names");
  assert.equal(churchRow({ type: "way", id: 7, center: { lat: 25, lon: 121.5 }, tags: { religion: "christian", name: "靈糧堂" } }, "tw").source_id, "way/7");
  assert.equal(churchRow({ type: "way", id: 8, tags: { religion: "christian", name: "x" } }, "tw"), null, "no position");
  assert.equal(churchRow(place({ name: "a", website: "javascript:alert(1)" }), "kr").website, null);
});

test("church rows: regions from the area sections, duplicates merged", () => {
  const elements = [
    place({ name: "새문안교회", denomination: "presbyterian" }, { id: 1, lat: 37.5705, lon: 126.9717 }),
    { type: "way", id: 2, center: { lat: 37.5706, lon: 126.9718 }, tags: { religion: "christian", name: "새문안 교회", "addr:full": "서울 종로구 새문안로 79", denomination: "presbyterian" } },
    place({ name: "해운대교회" }, { id: 3, lat: 35.16, lon: 129.16 }),
    place({ name: "명동성당", denomination: "catholic" }, { id: 4 }),
    place({ name: "독도교회" }, { id: 5, lat: 37.24, lon: 131.86 }),
    { type: "area", id: 3600001, tags: { name: "서울특별시" } },
    { type: "node", id: 1 }, { type: "way", id: 2 }, { type: "node", id: 4 },
    { type: "area", id: 3600002, tags: { name: "부산광역시" } },
    { type: "node", id: 3 },
  ];
  const rows = churchRows(elements, "kr");
  assert.deepEqual(rows.map((row) => [row.name, row.region, row.source_id]), [["새문안 교회", "서울특별시", "way/2"], ["해운대교회", "부산광역시", "node/3"], ["독도교회", null, "node/5"]]);
});

test("church rows: Korean districts from admin_level 6 and 7 areas", () => {
  const elements = [
    place({ name: "소사교회" }, { id: 1, lat: 37.48, lon: 126.79 }),
    place({ name: "종로교회" }, { id: 2, lat: 37.57, lon: 126.98 }),
    place({ name: "포항교회" }, { id: 3, lat: 36.01, lon: 129.34 }),
    place({ name: "울릉교회" }, { id: 4, lat: 37.48, lon: 130.9 }),
    place({ name: "경계교회" }, { id: 5, lat: 37.49, lon: 126.82 }),
    { type: "area", id: 1, tags: { name: "경기도", admin_level: "4" } }, { type: "node", id: 1 },
    { type: "area", id: 2, tags: { name: "서울특별시", admin_level: "4" } }, { type: "node", id: 2 },
    { type: "area", id: 3, tags: { name: "부천시", admin_level: "6" } }, { type: "node", id: 1 },
    { type: "area", id: 4, tags: { name: "종로구", admin_level: "6" } }, { type: "node", id: 2 },
    { type: "area", id: 5, tags: { name: "소사구", admin_level: "7" } }, { type: "node", id: 1 },
    // A 일반구 without its city is not used ("남구" alone is in several cities).
    { type: "area", id: 6, tags: { name: "남구", admin_level: "7" } }, { type: "node", id: 3 },
    // On a border: the first area listed wins.
    { type: "area", id: 7, tags: { name: "중구", admin_level: "6" } }, { type: "node", id: 2 },
    // In two cities: the first city, and no 일반구 (it could be the other city's).
    { type: "area", id: 8, tags: { name: "구로구", admin_level: "6" } }, { type: "node", id: 5 },
    { type: "area", id: 9, tags: { name: "부천시", admin_level: "6" } }, { type: "node", id: 5 },
    { type: "area", id: 10, tags: { name: "소사구", admin_level: "7" } }, { type: "node", id: 5 },
  ];
  assert.deepEqual(churchRows(elements, "kr").map((row) => [row.name, row.region, row.district]), [
    ["소사교회", "경기도", "부천시 소사구"], ["종로교회", "서울특별시", "종로구"], ["포항교회", null, null], ["울릉교회", null, null], ["경계교회", null, "구로구"],
  ]);
});

test("overpass query and SQL", () => {
  assert.match(overpassQuery("kr"), /"ISO3166-1"="KR"/);
  assert.doesNotMatch(overpassQuery("kr"), /denomination/);
  assert.match(overpassQuery("kr"), /\["admin_level"~"\^\(6\|7\)\$"\]/);
  assert.doesNotMatch(overpassQuery("tw"), /admin_level"~/);
  assert.match(overpassQuery("fr"), /\["denomination"~"\^\(protestant\|/);
  const rows = [churchRow(place({ name: "O'Neil Church", denomination: "baptist" }, { id: 9 }), "kr", null)];
  const sql = churchSql(rows, "kr");
  assert.equal(sql.length, 2);
  assert.match(sql[0], /'O''Neil Church'/);
  assert.match(sql[0], /on conflict \(source, source_id\) where source_id is not null do update/);
  assert.match(sql[0], /where public\.churches\.verified_at is null;/);
  assert.match(sql[1], /source_id <> all\(array\['node\/9'\]::text\[\]\)/);
  // The hide refuses to take more than a quarter of the country at once.
  assert.match(sql[1], /^do \$\$/);
  assert.match(sql[1], /if gone > total \* 0\.25 then raise exception/);
  assert.match(sql[0], /\(country_code, name, denomination, latitude, longitude, address, region, district, website/);
  assert.match(sql[0], /  district = excluded\.district,/);
  assert.match(sql[0], /or \(public\.churches\.district is not null and public\.churches\.district is distinct from excluded\.district\)/);
  assert.match(sql[0], /geo_address = case when abs\(public\.churches\.latitude - excluded\.latitude\) > 0\.0005/);
  assert.equal(churchSql(Array.from({ length: 1700 }, () => rows[0]), "kr").length, 4);
});

test("addresses from reverse geocoding, in each country's order", () => {
  // Real Geoapify answers (trimmed).
  // Korea: the church's region, then Geoapify's road and number (its 시·도/구 are not used).
  assert.equal(geoAddress({ housenumber: "15", street: "문정로", district: "수지구", city: "용인시", county: "경기도", state: "경기도", distance: 2.7 }, "kr", "경기도"), "경기도 문정로 15");
  assert.equal(geoAddress({ housenumber: "43", street: "부일로763번길", county: "용산구", state: "서울", distance: 3 }, "kr", "경기도"), "경기도 부일로763번길 43");
  assert.equal(geoAddress({ housenumber: "43", street: "부일로763번길", county: "용산구", state: "서울", distance: 3 }, "kr", "경기도", "부천시 소사구"), "경기도 부천시 소사구 부일로763번길 43");
  assert.equal(geoAddress({ housenumber: "5", street: "Main Street", distance: 3 }, "kr", "경기도", "부천시"), null);
  assert.equal(geoAddress({ housenumber: "주공아파트 520동 27", street: "송파대로", distance: 3 }, "kr", "서울특별시"), "서울특별시 송파대로");
  assert.equal(geoAddress({ housenumber: "11", street: "군청길", distance: 30 }, "kr", null), "군청길 11");
  assert.equal(geoAddress({ housenumber: "5", street: "Main Street", distance: 3 }, "kr", "경기도"), null);
  assert.equal(geoAddress({ housenumber: "1", street: "湯德章大道", suburb: "中西區", district: "永華里", city: "臺南市", state: "臺南市", distance: 0.6 }, "tw"), "臺南市中西區湯德章大道1號");
  assert.equal(geoAddress({ housenumber: "7號", street: "民生東路一段70巷", suburb: "中山區", city: "臺北市", distance: 0 }, "tw"), "臺北市中山區民生東路一段70巷7號");
  assert.equal(geoAddress({ housenumber: "8", street: "中山路", suburb: "彰化市", county: "彰化縣", state: "臺灣省", distance: 5 }, "tw"), "彰化縣彰化市中山路8號");
  assert.equal(geoAddress({ housenumber: "１３５號", street: "南校街", city: "彰化市", county: "彰化縣", state: "台湾", distance: 24 }, "tw"), "彰化縣彰化市南校街135號");
  assert.equal(geoAddress({ housenumber: "5", street: "中正路", state: "台湾", distance: 5 }, "tw"), "中正路5號");
  assert.equal(geoAddress({ housenumber: "3", street: "科學路", suburb: "科學園區", city: "新竹市", distance: 5 }, "tw"), "新竹市科學路3號");
  assert.equal(geoAddress({ housenumber: "13", street: "Rue Notre Dame", city: "Lusignan", postcode: "86600", distance: 19 }, "fr"), "13 Rue Notre Dame, 86600 Lusignan");
  // Too far, or no street: not used.
  assert.equal(geoAddress({ housenumber: "59", street: "누리로", city: "세종특별자치시", distance: 123 }, "kr", "세종특별자치시"), null);
  assert.equal(geoAddress({ city: "용인시", distance: 3 }, "kr"), null);
  assert.equal(geoAddress(undefined, "kr"), null);
});

test("dot countries: no regions in the query, no address, other traditions left out", () => {
  const query = overpassQuery("jp");
  assert.match(query, /"ISO3166-1"="JP"/);
  assert.doesNotMatch(query, /"admin_level"="4"/);
  assert.match(query, /"denomination"~/);
  assert.match(overpassQuery("kr"), /"admin_level"="4"/);
  const row = churchRow(place({ denomination: "baptist", name: "Grace Church", "addr:street": "Main St", "addr:housenumber": "1" }), "nl");
  assert.equal(row.address, null);
  assert.equal(row.country_code, "nl");
  assert.equal(churchRow(place({ denomination: "protestant", name: "Iglesia ni Cristo Locale" }), "ph"), null);
  assert.equal(churchRow(place({ denomination: "christian", name: "カトリック教会" }), "jp"), null);
  assert.equal(churchRow(place({ denomination: "protestant", name: "Rooms-Katholieke Kerk" }), "nl"), null);
  assert.equal(churchRow(place({ denomination: "protestant", name: "日本基督教団 東京教会" }), "jp")?.denomination, null);
});

/* StockBox — 바코드 라벨 인쇄 화면 (용지 98종, Code 128·EAN-13·QR, 템플릿).
   첫 화면을 가볍게 하려고 app.js에서 떼어 냄: 라벨 화면을 열 때만 불러옴(loadScript). app.js의 전역 도우미($, esc, S, tapi 등)를 그대로 씀. */
'use strict';
// ---------------- 바코드 라벨 인쇄 ----------------
// 용지(라벨 용지 98종·감열지·사용자 정의) + 디자인(바코드·QR·글자, {{제품명}} 같은 값 넣기) = 템플릿. 템플릿은 팀이 함께 씀(서버 저장).
// 크기는 모두 mm로 계산. 화면 미리보기는 --mm(1mm당 px), 인쇄는 --mm: 1mm 로 같은 마크업을 씀.
// 라벨 용지 규격 (mm). 출처: 폼텍 — 워드 레이블 설정값 공개 자료, Avery — 공개 템플릿 측정값. [id, 제조사, 이름, 용지, 용지폭, 용지높이, 라벨폭, 라벨높이, 가로개수, 세로개수, 위여백, 왼쪽여백, 가로간격, 세로간격]
const LABEL_PAPER_ROWS = [
  ["formtec-3100", "Formtec (폼텍)", "Formtec 3100", "A4", 210, 297, 38.1, 21.2, 5, 13, 10.7, 4.6, 2.5, 0],
  ["formtec-3101", "Formtec (폼텍)", "Formtec 3101", "A4", 210, 297, 37.9, 19.2, 5, 12, 24.0, 5.8, 2.1, 1.9],
  ["formtec-3102", "Formtec (폼텍)", "Formtec 3102", "A4", 210, 297, 47.0, 26.9, 4, 10, 14.2, 7.0, 2.5, 0],
  ["formtec-3104", "Formtec (폼텍)", "Formtec 3104", "A4", 210, 297, 62.7, 30.1, 3, 9, 11.0, 8.4, 2.5, 0],
  ["formtec-3105", "Formtec (폼텍)", "Formtec 3105", "A4", 210, 297, 63.5, 38.1, 3, 7, 15.8, 8.0, 2.5, 0],
  ["formtec-3106", "Formtec (폼텍)", "Formtec 3106", "A4", 210, 297, 64.0, 33.9, 3, 8, 12.5, 6.5, 2.5, 0],
  ["formtec-3107", "Formtec (폼텍)", "Formtec 3107", "A4", 210, 297, 99.1, 33.9, 2, 8, 14.2, 4.7, 2.5, 0],
  ["formtec-3108", "Formtec (폼텍)", "Formtec 3108", "A4", 210, 297, 99.1, 38.1, 2, 7, 13.8, 5.0, 2.5, 0],
  ["formtec-3109", "Formtec (폼텍)", "Formtec 3109", "A4", 210, 297, 100.0, 29.9, 2, 9, 13.5, 3.7, 2.5, 0],
  ["formtec-3110", "Formtec (폼텍)", "Formtec 3110", "A4", 210, 297, 26.0, 29.5, 6, 9, 7.0, 17.0, 4.0, 2.0],
  ["formtec-3111", "Formtec (폼텍)", "Formtec 3111", "A4", 210, 297, 20.0, 20.0, 8, 13, 18.0, 14.5, 3.0, 0],
  ["formtec-3112", "Formtec (폼텍)", "Formtec 3112", "A4", 210, 297, 63.5, 70.0, 3, 4, 7.9, 7.0, 2.5, 0],
  ["formtec-3114", "Formtec (폼텍)", "Formtec 3114", "A4", 210, 297, 99.1, 67.7, 2, 4, 13.0, 4.0, 2.5, 0],
  ["formtec-3116", "Formtec (폼텍)", "Formtec 3116", "A4", 210, 297, 99.1, 93.1, 2, 3, 7.0, 4.5, 2.5, 0],
  ["formtec-3118", "Formtec (폼텍)", "Formtec 3118", "A4", 210, 297, 99.1, 140.0, 2, 2, 8.0, 5.0, 2.5, 5.0],
  ["formtec-3120", "Formtec (폼텍)", "Formtec 3120", "A4", 210, 297, 200.0, 140.0, 1, 2, 8.0, 5.0, 0, 5.0],
  ["formtec-3130", "Formtec (폼텍)", "Formtec 3130", "A4", 210, 297, 209.0, 296.0, 1, 1, 0.0, 0.0, 1.0, 1.0],
  ["formtec-3136", "Formtec (폼텍)", "Formtec 3136", "A4", 210, 297, 46.0, 8.0, 4, 34, 10.5, 8.5, 3.0, 0],
  ["formtec-3142", "Formtec (폼텍)", "Formtec 3142", "A4", 210, 297, 72.0, 13.0, 2, 21, 11.0, 28.0, 10.0, 0],
  ["formtec-3145", "Formtec (폼텍)", "Formtec 3145", "A4", 210, 297, 30.0, 9.0, 5, 29, 18.0, 20.0, 5.0, 0],
  ["formtec-3154", "Formtec (폼텍)", "Formtec 3154", "A4", 210, 297, 62.5, 15.0, 3, 18, 11.0, 8.4, 2.5, 0],
  ["formtec-3181", "Formtec (폼텍)", "Formtec 3181", "A4", 210, 297, 53.0, 10.0, 3, 27, 12.0, 15.5, 10.0, 0],
  ["formtec-3189", "Formtec (폼텍)", "Formtec 3189", "A4", 210, 297, 25.4, 10.0, 7, 27, 12.0, 8.2, 2.6, 0],
  ["formtec-3203", "Formtec (폼텍)", "Formtec 3203", "A4", 210, 297, 200.0, 93.0, 1, 3, 9.0, 5.0, 0, 0],
  ["formtec-3212", "Formtec (폼텍)", "Formtec 3212", "A4", 210, 297, 100.0, 45.0, 2, 6, 10.0, 3.7, 2.5, 0],
  ["formtec-3216", "Formtec (폼텍)", "Formtec 3216", "A4", 210, 297, 20.0, 10.0, 8, 27, 12.0, 14.5, 3.0, 0],
  ["formtec-3218", "Formtec (폼텍)", "Formtec 3218", "A4", 210, 297, 63.5, 45.0, 3, 6, 10.0, 7.2, 2.5, 0],
  ["formtec-3219", "Formtec (폼텍)", "Formtec 3219", "A4", 210, 297, 100.0, 24.5, 2, 11, 13.0, 4.0, 2.0, 0],
  ["formtec-3510", "Formtec (폼텍)", "Formtec 3510", "A4", 210, 297, 88.9, 52.0, 2, 5, 17.5, 11.9, 8.5, 0],
  ["formtec-3610", "Formtec (폼텍)", "Formtec 3610", "A4", 210, 297, 69.8, 69.8, 2, 4, 7.0, 31.0, 8.0, 2.0],
  ["formtec-3615", "Formtec (폼텍)", "Formtec 3615", "A4", 210, 297, 70.0, 52.0, 2, 5, 18.5, 31.0, 8.0, 0],
  ["formtec-3620", "Formtec (폼텍)", "Formtec 3620", "A4", 210, 297, 119.3, 42.8, 1, 6, 19.0, 45.0, 0, 0],
  ["formtec-3621", "Formtec (폼텍)", "Formtec 3621", "A4", 210, 297, 95.0, 14.0, 2, 18, 22.5, 9.0, 2.0, 0],
  ["formtec-3622", "Formtec (폼텍)", "Formtec 3622", "A4", 210, 297, 30.0, 14.0, 6, 16, 21.5, 10.0, 2.0, 2.0],
  ["formtec-3623", "Formtec (폼텍)", "Formtec 3623", "A4", 210, 297, 46.0, 11.0, 4, 21, 16.5, 5.7, 4.6, 1.6],
  ["formtec-3624", "Formtec (폼텍)", "Formtec 3624", "A4", 210, 297, 150.0, 28.0, 1, 9, 25.0, 30.0, 0, 0],
  ["formtec-3625", "Formtec (폼텍)", "Formtec 3625", "A4", 210, 297, 160.0, 38.0, 1, 7, 15.5, 25.0, 0, 0],
  ["formtec-3626", "Formtec (폼텍)", "Formtec 3626", "A4", 210, 297, 160.0, 60.0, 1, 4, 28.5, 25.0, 0, 0],
  ["formtec-3627", "Formtec (폼텍)", "Formtec 3627", "A4", 210, 297, 48.0, 130.0, 4, 2, 15.0, 9.0, 0, 7.0],
  ["formtec-3628", "Formtec (폼텍)", "Formtec 3628", "A4", 210, 297, 12.0, 130.0, 15, 2, 15.0, 15.0, 0, 7.0],
  ["formtec-3630", "Formtec (폼텍)", "Formtec 3630", "A4", 210, 297, 89.0, 42.0, 2, 6, 23.0, 14.7, 2.5, 0],
  ["formtec-3639", "Formtec (폼텍)", "Formtec 3639", "A4", 210, 297, 38.0, 38.0, 4, 5, 28.0, 22.2, 4.5, 12.7],
  ["formtec-3640", "Formtec (폼텍)", "Formtec 3640", "A4", 210, 297, 63.0, 63.0, 3, 4, 15.0, 5.0, 5.1, 4.7],
  ["formtec-3641", "Formtec (폼텍)", "Formtec 3641", "A4", 210, 297, 20.0, 20.0, 9, 12, 14.0, 5.0, 2.5, 2.5],
  ["formtec-3667", "Formtec (폼텍)", "Formtec 3667", "A4", 210, 297, 76.0, 44.0, 2, 6, 10.0, 27.0, 4.0, 2.0],
  ["formtec-3676", "Formtec (폼텍)", "Formtec 3676", "A4", 210, 297, 40.0, 14.0, 4, 19, 14.0, 17.5, 5.0, 0],
  ["formtec-3677", "Formtec (폼텍)", "Formtec 3677", "A4", 210, 297, 30.0, 21.0, 6, 13, 10.0, 8.75, 2.5, 0],
  ["formtec-3700", "Formtec (폼텍)", "Formtec 3700", "A4", 210, 297, 90.1, 50.2, 2, 5, 23.5, 15.0, 0, 0],
  ["formtec-3710", "Formtec (폼텍)", "Formtec 3710", "A4", 210, 297, 90.1, 54.2, 2, 5, 14.0, 15.0, 0, 0],
  ["formtec-3910f", "Formtec (폼텍)", "Formtec 3910F", "A4", 210, 297, 76.0, 44.0, 2, 6, 10.0, 27.0, 4.0, 2.0],
  ["formtec-3910s", "Formtec (폼텍)", "Formtec 3910S", "A4", 210, 297, 146.0, 17.8, 1, 13, 19.0, 32.0, 0, 2.0],
  ["formtec-3990", "Formtec (폼텍)", "Formtec 3990", "A4", 210, 297, 40.0, 40.0, 4, 7, 7.0, 20.5, 3.0, 0],
  ["formtec-2308", "Formtec (폼텍)", "Formtec 2308", "A4", 210, 297, 90.0, 60.0, 2, 4, 13.5, 7.5, 15.0, 10.0],
  ["formtec-200", "Formtec (폼텍)", "Formtec 200", "A6", 105, 148, 75.0, 38.0, 1, 3, 13.0, 15.0, 0, 4.0],
  ["formtec-205", "Formtec (폼텍)", "Formtec 205", "A6", 105, 148, 87.0, 40.0, 1, 3, 10.0, 9.0, 0, 4.0],
  ["formtec-210", "Formtec (폼텍)", "Formtec 210", "A6", 105, 148, 32.0, 52.0, 2, 2, 19.0, 18.5, 4.0, 6.0],
  ["formtec-220", "Formtec (폼텍)", "Formtec 220", "A6", 105, 148, 75.0, 25.0, 1, 5, 5.5, 15.0, 0, 3.0],
  ["formtec-225", "Formtec (폼텍)", "Formtec 225", "A6", 105, 148, 75.0, 20.0, 1, 6, 6.5, 15.0, 0, 3.0],
  ["formtec-230", "Formtec (폼텍)", "Formtec 230", "A6", 105, 148, 21.0, 52.0, 4, 2, 16.0, 6.0, 3.0, 12.0],
  ["formtec-235", "Formtec (폼텍)", "Formtec 235", "A6", 105, 148, 22.0, 32.0, 4, 4, 5.5, 4.0, 3.0, 3.0],
  ["formtec-240", "Formtec (폼텍)", "Formtec 240", "A6", 105, 148, 45.0, 13.0, 2, 9, 3.5, 5.5, 4.0, 3.0],
  ["formtec-245", "Formtec (폼텍)", "Formtec 245", "A6", 105, 148, 23.0, 23.0, 4, 6, 5.0, 6.5, 0, 0],
  ["formtec-275", "Formtec (폼텍)", "Formtec 275", "A6", 105, 148, 86.0, 34.0, 1, 3, 13.0, 9.5, 0, 10.0],
  ["formtec-3915f", "Formtec (폼텍)", "Formtec 3915F", "A6", 105, 148, 36.0, 53.0, 2, 2, 20.0, 12.0, 9.0, 0],
  ["formtec-3916f", "Formtec (폼텍)", "Formtec 3916F", "A6", 105, 148, 28.0, 21.0, 3, 5, 15.0, 10.5, 0, 3.0],
  ["formtec-3916s", "Formtec (폼텍)", "Formtec 3916S", "A6", 105, 148, 42.0, 9.0, 2, 9, 15.0, 10.5, 0, 4.0],
  ["formtec-3918f", "Formtec (폼텍)", "Formtec 3918F", "A6", 105, 148, 85.0, 12.0, 1, 10, 14.0, 10.0, 0, 0],
  ["formtec-3918s", "Formtec (폼텍)", "Formtec 3918S", "A6", 105, 148, 75.0, 10.0, 1, 11, 18.0, 15.0, 0, 0],
  ["formtec-3301", "Formtec (폼텍)", "Formtec 3301", "A6", 100, 148, 77.0, 106.0, 1, 1, 21.0, 11.5, 0, 0],
  ["formtec-3304", "Formtec (폼텍)", "Formtec 3304", "A6", 100, 148, 37.0, 51.5, 2, 2, 21.0, 11.5, 3.0, 3.0],
  ["formtec-3316", "Formtec (폼텍)", "Formtec 3316", "A6", 100, 148, 17.0, 24.3, 4, 4, 21.0, 11.5, 3.0, 3.0],
  ["formtec-3320", "Formtec (폼텍)", "Formtec 3320", "A6", 100, 148, 23.0, 23.0, 3, 4, 23.5, 12.5, 3.0, 3.0],
  ["formtec-7001", "Formtec (폼텍)", "Formtec 7001", "Letter", 215.9, 279.4, 215.0, 278.0, 1, 1, 0.0, 0.0, 1.0, 1.0],
  ["formtec-7002", "Formtec (폼텍)", "Formtec 7002", "Letter", 215.9, 279.4, 215.9, 139.7, 1, 2, 0.0, 0.0, 0, 0],
  ["formtec-7006", "Formtec (폼텍)", "Formtec 7006", "Letter", 215.9, 279.4, 101.6, 84.7, 2, 3, 12.7, 4.0, 4.8, 0],
  ["formtec-7008", "Formtec (폼텍)", "Formtec 7008", "Letter", 215.9, 279.4, 85.7, 59.2, 2, 4, 14.8, 17.5, 9.6, 4.3],
  ["formtec-7010", "Formtec (폼텍)", "Formtec 7010", "Letter", 215.9, 279.4, 101.6, 50.8, 2, 5, 12.7, 4.0, 4.8, 0],
  ["formtec-7012", "Formtec (폼텍)", "Formtec 7012", "Letter", 215.9, 279.4, 101.6, 38.1, 2, 6, 25.4, 4.2, 3.2, 0],
  ["formtec-7014", "Formtec (폼텍)", "Formtec 7014", "Letter", 215.9, 279.4, 101.6, 33.8, 2, 7, 21.1, 4.0, 4.8, 0],
  ["formtec-7020", "Formtec (폼텍)", "Formtec 7020", "Letter", 215.9, 279.4, 101.6, 25.4, 2, 10, 12.7, 4.0, 4.8, 0],
  ["formtec-7030", "Formtec (폼텍)", "Formtec 7030", "Letter", 215.9, 279.4, 66.6, 25.4, 3, 10, 12.7, 4.7, 3.2, 0],
  ["formtec-7032", "Formtec (폼텍)", "Formtec 7032", "Letter", 215.9, 279.4, 44.4, 31.7, 4, 8, 12.7, 11.9, 4.8, 0],
  ["formtec-7080", "Formtec (폼텍)", "Formtec 7080", "Letter", 215.9, 279.4, 44.4, 12.7, 4, 20, 12.7, 7.9, 7.7, 0],
  ["formtec-7130", "Formtec (폼텍)", "Formtec 7130", "Letter", 215.9, 279.4, 87.3, 16.9, 2, 15, 12.7, 13.4, 14.3, 0],
  ["formtec-7210", "Formtec (폼텍)", "Formtec 7210", "Letter", 215.9, 279.4, 88.9, 50.8, 2, 5, 12.7, 19.0, 0, 0],
  ["formtec-7412", "Formtec (폼텍)", "Formtec 7412", "Letter", 215.9, 279.4, 62.1, 62.1, 3, 4, 13.4, 7.1, 7.7, 1.4],
  ["formtec-7424", "Formtec (폼텍)", "Formtec 7424", "Letter", 215.9, 279.4, 41.3, 41.3, 4, 6, 12.4, 11.1, 9.2, 1.4],
  ["formtec-7710", "Formtec (폼텍)", "Formtec 7710", "Letter", 215.9, 279.4, 77.8, 46.5, 2, 5, 23.3, 27.1, 6.0, 0],
  ["formtec-7712", "Formtec (폼텍)", "Formtec 7712", "Letter", 215.9, 279.4, 88.9, 42.3, 2, 6, 12.7, 12.7, 12.7, 0],
  ["formtec-7715", "Formtec (폼텍)", "Formtec 7715", "Letter", 215.9, 279.4, 147.6, 16.9, 1, 15, 12.7, 34.1, 0, 0],
  ["formtec-7815", "Formtec (폼텍)", "Formtec 7815", "Letter", 215.9, 279.4, 68.3, 50.8, 3, 5, 12.7, 3.2, 2.3, 0],
  ["avery-l7160", "Avery", "Avery L7160", "A4", 210, 297, 63.5, 38.1, 3, 7, 15.15, 7.21, 2.54, 0.0],
  ["avery-l7159", "Avery", "Avery L7159", "A4", 210, 297, 63.5, 33.9, 3, 8, 12.9, 6.5, 2.5, 0.0],
  ["avery-l7162", "Avery", "Avery L7162", "A4", 210, 297, 99.1, 33.9, 2, 8, 12.9, 4.7, 2.5, 0.0],
  ["avery-l7163", "Avery", "Avery L7163", "A4", 210, 297, 99.1, 38.1, 2, 7, 15.2, 4.7, 2.5, 0.0],
  ["avery-l7651", "Avery", "Avery L7651", "A4", 210, 297, 38.1, 21.2, 5, 13, 10.7, 4.8, 2.5, 0.0],
  ["avery-5160", "Avery", "Avery 5160", "Letter", 215.9, 279.4, 66.7, 25.4, 3, 10, 12.7, 4.8, 3.2, 0.0],
  ["avery-5167", "Avery", "Avery 5167", "Letter", 215.9, 279.4, 44.45, 12.7, 4, 20, 12.7, 7.1, 7.95, 0.0]
];
const LABEL_PAPERS = LABEL_PAPER_ROWS.map(([id, maker, name, paper, pw, ph, lw, lh, cols, rows, top, left, gx, gy]) => ({ id, maker, name, paper, pw, ph, lw, lh, cols, rows, top, left, gx, gy }));
const THERMAL_SIZES = [[40, 20], [40, 30], [50, 20], [50, 30], [60, 30], [60, 40], [70, 40], [80, 50], [100, 50], [100, 100], [100, 150]];
const PAPER_FIELDS = [['pw', '용지 너비', 'mm'], ['ph', '용지 높이', 'mm'], ['lw', '라벨 너비', 'mm'], ['lh', '라벨 높이', 'mm'], ['cols', '가로 개수', '개'], ['rows', '세로 개수', '개'],
  ['top', '위쪽 여백', 'mm'], ['left', '왼쪽 여백', 'mm'], ['gx', '가로 간격', 'mm'], ['gy', '세로 간격', 'mm']];
// 라벨에 넣을 수 있는 값: {{제품명}} 처럼 씀. 팀이 만든 속성도 이름으로 넣을 수 있음.
function labelTokens() {
  const base = [['제품명', (p) => p.name], ['SKU', (p) => p.sku], ['바코드', (p) => p.barcode || p.sku], ['구매가', (p) => won(p.cost)], ['판매가', (p) => won(p.price)],
    ['브랜드', (p) => p.brand], ['카테고리', (p) => p.category], ['재고', (p) => fmtNum(p.total)]];
  return [...base, ...(S.attributes || []).filter((a) => !base.some(([n]) => n === a.name)).map((a) => [a.name, (p) => p.attrs?.[a.id] || ''])];
}
const fillTokens = (text, p, toks) => String(text || '').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, k) => { const t = toks.find(([n]) => n === k); return t ? String(t[1](p) ?? '') : ''; });
// 기본 디자인 (골라서 그대로 쓰거나, 고쳐서 템플릿으로 저장)
const T_TEXT = (text = '', o = {}) => ({ text, size: 8, bold: false, align: 'center', lines: 1, ...o });
const LABEL_DESIGNS = [
  { key: 'bc', kind: '바코드', name: '바코드만', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT(), bottom: T_TEXT() },
  { key: 'bc-name', kind: '바코드', name: '제품명 + 바코드', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT('{{제품명}}', { bold: true }), bottom: T_TEXT() },
  { key: 'bc-name-price', kind: '바코드', name: '제품명 + 바코드 + 판매가', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT('{{제품명}}', { bold: true }), bottom: T_TEXT('{{판매가}}', { bold: true, size: 9 }) },
  { key: 'bc-sku', kind: '바코드', name: 'SKU + 바코드', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT('{{SKU}}'), bottom: T_TEXT() },
  { key: 'qr-name', kind: 'QR 코드', name: 'QR + 제품명·SKU', code: { sym: 'qr', value: '{{바코드}}', human: false }, top: T_TEXT('{{제품명}}', { bold: true, align: 'left', lines: 2 }), bottom: T_TEXT('{{SKU}}', { align: 'left', size: 7 }) },
  { key: 'qr', kind: 'QR 코드', name: 'QR만', code: { sym: 'qr', value: '{{바코드}}', human: false }, top: T_TEXT(), bottom: T_TEXT() },
  { key: 'text', kind: '글자', name: '제품명·SKU·판매가', code: { sym: 'none', value: '', human: false }, top: T_TEXT('{{제품명}}\n{{SKU}}\n{{판매가}}', { lines: 3, size: 9 }), bottom: T_TEXT() },
];
// ---- 코드 그리기 ----
// Code 128: 숫자만 짝수 자리면 C, 그 밖은 B. 영문·숫자·기호만 담을 수 있음(한글 불가).
function code128Bars(text) {
  let codes;
  if (/^\d+$/.test(text) && text.length % 2 === 0 && text.length >= 4) { codes = [105]; for (let i = 0; i < text.length; i += 2) codes.push(+text.slice(i, i + 2)); }
  else { codes = [104]; for (const ch of text) codes.push(ch.charCodeAt(0) - 32); }
  codes.push(codes.reduce((s, c, i) => s + c * (i || 1), 0) % 103, 106);
  const mods = []; for (const c of codes) { const p = C128[c]; for (let i = 0; i < p.length; i++) mods.push([i % 2 === 0, +p[i]]); }
  return { mods, quiet: 10 };
}
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const EAN_PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const eanCheck = (d12) => (10 - ([...d12].reduce((s, c, i) => s + +c * (i % 2 ? 3 : 1), 0) % 10)) % 10;
function ean13Bars(text) {
  if (!/^\d{12,13}$/.test(text)) return { err: 'EAN-13은 숫자 12~13자리만 됩니다.' };
  const d = text.length === 12 ? text + eanCheck(text) : text;
  if (+d[12] !== eanCheck(d.slice(0, 12))) return { err: 'EAN-13 마지막 자리(검사 숫자)가 맞지 않습니다.' };
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (EAN_PAR[+d[0]][i - 1] === 'L' ? EAN_L : EAN_G)[+d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += [...EAN_L[+d[i]]].map((b) => (b === '1' ? '0' : '1')).join('');
  bits += '101';
  const mods = []; for (const b of bits) { const on = b === '1'; if (mods.length && mods[mods.length - 1][0] === on) mods[mods.length - 1][1]++; else mods.push([on, 1]); }
  return { mods, quiet: 11, text: d };
}
// 막대 바코드 SVG. 글자는 HTML로 따로 그림. 가로로 늘려도 막대 비율은 그대로라 스캔됨.
function barsSVG({ mods, quiet }) {
  let x = quiet, rects = '';
  for (const [on, w] of mods) { if (on) rects += `<rect x="${x}" y="0" width="${w}" height="10"/>`; x += w; }
  return `<svg viewBox="0 0 ${x + quiet} 10" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true"><g fill="#000">${rects}</g></svg>`;
}
// 값 + 코드 종류 → { svg, text(사람이 읽는 글자), square(QR), err }
function labelCode(value, sym) {
  value = String(value || '').trim();
  if (sym === 'none') return {};
  if (!value) return { err: '코드에 넣을 값이 비어 있습니다.' };
  if (sym === 'qr') { const svg = qrSVG(value); return svg ? { svg, square: true } : { err: 'QR에 담기에 너무 깁니다 (한글 약 70자까지).' }; }
  if (sym === 'ean13') { const b = ean13Bars(value); return b.err ? { err: b.err } : { svg: barsSVG(b), text: b.text }; }
  if (/[^\x20-\x7e]/.test(value)) return { err: 'Code 128에는 영문·숫자·기호만 넣을 수 있습니다. QR 코드를 쓰세요.' };
  return { svg: barsSVG(code128Bars(value)), text: value };
}
// ---------------- QR 코드 (바이트 모드, 오류 복원 M, 버전 1~10) ----------------
// 외부 라이브러리 없이 만든 QR 인코더: 제품명(한글)·URL·바코드 값 정도(최대 213바이트)를 담음.
const QR_M = [null, [16, 10, [[1, 16]]], [28, 16, [[1, 28]]], [44, 26, [[1, 44]]], [64, 18, [[2, 32]]], [86, 24, [[2, 43]]],
  [108, 16, [[4, 27]]], [124, 18, [[4, 31]]], [154, 22, [[2, 38], [2, 39]]], [182, 22, [[3, 36], [2, 37]]], [216, 26, [[4, 43], [1, 44]]]];
const QR_ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]; })();
const gfMul = (a, b) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);
function rsEncode(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= gfMul(c, GF_EXP[i]); }); gen = g; }
  const res = new Array(n).fill(0);
  for (const d of data) { const f = d ^ res.shift(); res.push(0); for (let j = 0; j < n; j++) res[j] ^= gfMul(gen[j + 1], f); }
  return res;
}
function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  let ver = 1;
  while (ver <= 10 && QR_M[ver][0] < Math.ceil((4 + (ver < 10 ? 8 : 16) + bytes.length * 8) / 8)) ver++;
  if (ver > 10) return null; // 너무 김
  const [dataCw, ecCw, groups] = QR_M[ver];
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, dataCw * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; cw.length < dataCw; pad ^= 0xec ^ 0x11) cw.push(pad);
  const blocks = []; let off = 0;
  for (const [cnt, len] of groups) for (let i = 0; i < cnt; i++) { const d = cw.slice(off, off + len); off += len; blocks.push({ d, e: rsEncode(d, ecCw) }); }
  const seq = [];
  for (let i = 0; i < Math.max(...blocks.map((b) => b.d.length)); i++) blocks.forEach((b) => { if (i < b.d.length) seq.push(b.d[i]); });
  for (let i = 0; i < ecCw; i++) blocks.forEach((b) => seq.push(b.e[i]));
  const N = ver * 4 + 17;
  const m = Array.from({ length: N }, () => new Array(N).fill(null));
  const fn = Array.from({ length: N }, () => new Array(N).fill(false));
  const set = (r, c, v) => { m[r][c] = v; fn[r][c] = true; };
  const finder = (r0, c0) => { for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) { const rr = r0 + r, cc = c0 + c; if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
    set(rr, cc, r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))); } };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const al = QR_ALIGN[ver];
  // 위치 찾기 무늬와 겹치는 자리만 건너뜀 (타이밍 줄 위의 정렬 무늬는 그려야 함)
  for (const r of al) for (const c of al) { if ((r < 9 && c < 9) || (r < 9 && c > N - 10) || (r > N - 10 && c < 9)) continue; for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1); }
  set(N - 8, 8, true); // 어두운 모듈
  for (let i = 0; i < 9; i++) { if (!fn[8][i]) fn[8][i] = true; if (!fn[i][8]) fn[i][8] = true; }
  for (let i = 0; i < 8; i++) { fn[8][N - 1 - i] = true; fn[N - 1 - i][8] = true; }
  if (ver >= 7) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { fn[i][N - 11 + j] = true; fn[N - 11 + j][i] = true; }
  // 데이터 배치 (오른쪽 아래부터 지그재그)
  const dbits = []; seq.forEach((b) => { for (let i = 7; i >= 0; i--) dbits.push((b >> i) & 1); });
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < N; vert++) for (let j = 0; j < 2; j++) {
      const c = right - j, up = ((right + 1) & 2) === 0, r = up ? N - 1 - vert : vert;
      if (!fn[r][c]) m[r][c] = k < dbits.length ? dbits[k++] === 1 : false;
    }
  }
  const MASKS = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];
  const bch = (data, poly, deg) => { let v = data << deg; for (let i = 30; i >= deg; i--) if ((v >> i) & 1) v ^= poly << (i - deg); return (data << deg) | v; };
  const drawInfo = (mm, mask) => {
    const f = bch((0 << 3) | mask, 0x537, 10) ^ 0x5412; // 오류 복원 M = 00
    for (let i = 0; i < 15; i++) {
      const b = ((f >> i) & 1) === 1;
      if (i < 6) mm[i][8] = b; else if (i < 8) mm[i + 1][8] = b; else mm[N - 15 + i][8] = b;
      if (i < 8) mm[8][N - 1 - i] = b; else if (i < 9) mm[8][15 - i] = b; else mm[8][14 - i] = b;
    }
    mm[N - 8][8] = true;
    if (ver >= 7) { const v = bch(ver, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = ((v >> i) & 1) === 1; mm[Math.floor(i / 3)][N - 11 + (i % 3)] = b; mm[N - 11 + (i % 3)][Math.floor(i / 3)] = b; } }
  };
  const penalty = (mm) => {
    let p = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { let run = 1;
      for (let j = 1; j < N; j++) { const a = pass ? mm[j][i] : mm[i][j], b = pass ? mm[j - 1][i] : mm[i][j - 1];
        if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) { const v = mm[r][c]; if (v === mm[r][c + 1] && v === mm[r + 1][c] && v === mm[r + 1][c + 1]) p += 3; }
    const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let i = 0; i < N; i++) for (let j = 0; j <= N - 11; j++) for (const pt of [pat, pat2]) {
      if (pt.every((v, x) => +mm[i][j + x] === v)) p += 40;
      if (pt.every((v, x) => +mm[j + x][i] === v)) p += 40;
    }
    const dark = mm.flat().filter(Boolean).length;
    p += Math.floor(Math.abs((dark * 100) / (N * N) - 50) / 5) * 10;
    return p;
  };
  let best = null, bestP = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const mm = m.map((row, r) => row.map((v, c) => (fn[r][c] ? v : v !== MASKS[mask](r, c))));
    drawInfo(mm, mask);
    const pp = penalty(mm);
    if (pp < bestP) { bestP = pp; best = mm; }
  }
  return best;
}
function qrSVG(text) {
  const q = qrMatrix(text); if (!q) return null;
  const N = q.length; let d = '';
  q.forEach((row, r) => row.forEach((v, c) => { if (v) d += `M${c + 4} ${r + 4}h1v1h-1z`; }));
  return `<svg class="qr-svg" viewBox="0 0 ${N + 8} ${N + 8}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${N + 8}" height="${N + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
// ---- 라벨 한 칸 ----
function labelTextHTML(t, p, toks) {
  const s = fillTokens(t.text, p, toks).trim();
  if (!s) return '';
  const lines = Math.max(1, +t.lines || 1);
  return `<div class="lt ${lines === 1 ? 'one' : ''}" style="--fs:${+t.size || 8};text-align:${t.align};font-weight:${t.bold ? 700 : 400};-webkit-line-clamp:${lines}">${esc(s).replace(/\n/g, '<br>')}</div>`;
}
function labelInnerHTML(p, D, toks) {
  const c = labelCode(fillTokens(D.code.value, p, toks), D.code.sym);
  const top = labelTextHTML(D.top, p, toks), bottom = labelTextHTML(D.bottom, p, toks);
  const code = c.err ? `<div class="l-err">${esc(c.err)}</div>` : c.svg ? `<div class="lc ${c.square ? 'sq' : ''}">${c.svg}</div>` : '';
  const human = c.text && D.code.human ? `<div class="lh">${esc(c.text)}</div>` : '';
  if (c.square && (top || bottom)) return `<div class="l-side">${code}<div class="l-texts">${top}${bottom}</div></div>`;
  return `${top}${code}${human}${bottom}`;
}
// ---- 용지 계산 ----
function labelLayout(o) {
  if (o.mode === 'thermal') return { pw: +o.tw, ph: +o.th, lw: +o.tw, lh: +o.th, cols: 1, rows: 1, top: 0, left: 0, gx: 0, gy: 0 };
  if (o.mode === 'custom') return Object.fromEntries(PAPER_FIELDS.map(([k]) => [k, Math.max(0, +o.custom[k] || 0)]));
  return LABEL_PAPERS.find((x) => x.id === o.paper) || LABEL_PAPERS[0];
}
function layoutProblem(L) {
  if (!(L.cols >= 1 && L.rows >= 1 && L.lw > 0 && L.lh > 0 && L.pw > 0 && L.ph > 0)) return '용지·라벨 크기와 개수를 모두 입력하세요.';
  const right = L.left + L.cols * L.lw + (L.cols - 1) * L.gx, bottom = L.top + L.rows * L.lh + (L.rows - 1) * L.gy;
  if (right > L.pw + 0.5) return `라벨이 용지 오른쪽 밖으로 ${(right - L.pw).toFixed(1)}mm 나갑니다. 라벨 너비·가로 개수·여백·간격을 줄이세요.`;
  if (bottom > L.ph + 0.5) return `라벨이 용지 아래쪽 밖으로 ${(bottom - L.ph).toFixed(1)}mm 나갑니다. 라벨 높이·세로 개수·여백·간격을 줄이세요.`;
  return '';
}
const LABEL_DEFAULT = () => ({ mode: 'sheet', paper: 'formtec-3100', tw: 50, th: 30, custom: Object.fromEntries(PAPER_FIELDS.map(([k]) => [k, LABEL_PAPERS[0][k]])),
  skip: 0, dx: 0, dy: 0, design: JSON.parse(JSON.stringify(LABEL_DESIGNS[1])), tplId: null });
const LB_DIAGRAM = `<svg viewBox="0 0 320 170" role="img" aria-label="용지 여백, 라벨 크기, 간격이 어디인지 보여주는 그림">
  <defs><marker id="lb-ar" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L6 3L0 6z"/></marker></defs>
  <rect class="d-paper" x="1" y="1" width="318" height="168" rx="4"/>
  <rect class="d-label" x="64" y="44" width="96" height="48" rx="3"/><rect class="d-label" x="172" y="44" width="96" height="48" rx="3"/>
  <rect class="d-label" x="64" y="104" width="96" height="48" rx="3"/><rect class="d-label" x="172" y="104" width="96" height="48" rx="3"/>
  <g class="d-dim"><line x1="40" y1="3" x2="40" y2="42"/><line x1="3" y1="128" x2="62" y2="128"/><line x1="67" y1="60" x2="157" y2="60"/>
    <line x1="186" y1="47" x2="186" y2="89"/><line x1="160" y1="34" x2="172" y2="34"/><line x1="110" y1="92" x2="110" y2="104"/></g>
  <g class="d-txt"><text x="45" y="26">위쪽 여백</text><text x="6" y="121">왼쪽 여백</text><text x="112" y="78" text-anchor="middle">라벨 너비</text>
    <text x="192" y="72">라벨 높이</text><text x="166" y="27" text-anchor="middle">가로 간격</text><text x="116" y="101.5" class="sm">세로 간격</text></g></svg>`;

async function pageLabels(el) {
  S.labelSel ||= new Map();
  let o = S.labelOpt;
  if (!o) {
    let saved = null; try { saved = JSON.parse(localStorage.getItem('sb_label_opt2') || 'null'); } catch {}
    o = S.labelOpt = saved && saved.design ? { ...LABEL_DEFAULT(), ...saved } : LABEL_DEFAULT();
  }
  const save = () => localStorage.setItem('sb_label_opt2', JSON.stringify(o));
  let templates = [];
  try { templates = await tapi('GET', '/label-templates'); } catch (e) { errToast(e); }
  if (!el.isConnected) return; // 불러오는 사이 다른 화면으로 감
  if (o.tplId && !templates.some((t) => t.id === o.tplId)) o.tplId = null;
  const toks = labelTokens();
  let qy = '', paperQ = '', lastField = null;
  const D = () => o.design;
  const R = document.createElement('div'); // 다시 그릴 때 이벤트가 겹치지 않게 매번 새 상자에 붙임
  el.replaceChildren(R);
  R.innerHTML = `${pageHead('바코드 라벨 인쇄', '바코드 인쇄', `<button class="btn btn-primary" id="lb-print">${icon('print')} 인쇄</button>`)}
    <div class="lb2">
        <section class="card lb-c-prod"><h2 class="h3">1. 인쇄할 제품 <span class="muted fs-sm fw-4" id="lb-total"></span></h2>
          <div class="search-box">${icon('search')}<input class="input" id="lb-q" placeholder="제품 검색" aria-label="제품 검색"></div>
          <div class="lb-bulk"><button type="button" class="text-btn" id="lb-fill-all">선택한 제품마다 용지 한 장씩 가득</button><button type="button" class="text-btn" id="lb-clear">선택 모두 해제</button></div>
          <div class="pick-list lb-list" id="lb-list"></div></section>
        <section class="card lb-c-paper"><h2 class="h3">2. 용지</h2>
          <div class="seg-toggle lb-mode" role="group" aria-label="용지 종류">${[['sheet', '라벨 용지'], ['thermal', '라벨 프린터'], ['custom', '사용자 정의']].map(([k, v]) => `<button type="button" data-mode="${k}" aria-pressed="${o.mode === k}" class="${o.mode === k ? 'on' : ''}">${v}</button>`).join('')}</div>
          <div id="lb-paper"></div>
          <details class="lb-adv"><summary>인쇄 위치 보정</summary><p class="muted fs-sm">인쇄물이 라벨 칸에서 밀려 나오면 그만큼 옮깁니다. (+ 는 오른쪽·아래)</p>
            <div class="grid-2"><div class="field"><label for="lb-dx">가로 (mm)</label><input class="input" id="lb-dx" type="number" step="0.5" value="${+o.dx || 0}"></div>
            <div class="field"><label for="lb-dy">세로 (mm)</label><input class="input" id="lb-dy" type="number" step="0.5" value="${+o.dy || 0}"></div></div></details></section>
        <section class="card lb-c-design"><h2 class="h3">3. 라벨 디자인</h2>
          <div class="field"><label for="lb-tpl">저장한 템플릿 <span class="muted fw-4">(용지 + 디자인, 팀이 함께 씀)</span></label>
            <div class="lb-tpl-row"><select class="input" id="lb-tpl"><option value="">— 새로 만들기 —</option>${templates.map((t) => `<option value="${t.id}" ${o.tplId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
            <button type="button" class="btn btn-icon" id="lb-tpl-del" aria-label="템플릿 삭제" title="템플릿 삭제" ${o.tplId ? '' : 'disabled'}>${icon('trash')}</button></div></div>
          <div class="lb-designs" id="lb-designs" role="group" aria-label="기본 디자인"></div>
          <div class="lb-tokens"><p class="muted fs-sm">값 넣기 — 누르면 마지막으로 고른 칸에 들어갑니다. 직접 <code>{{제품명}}</code>처럼 써도 됩니다.</p>${toks.map(([n]) => `<button type="button" class="tok" data-tok="${esc(n)}">${esc(n)}</button>`).join('')}</div>
          <div class="lb-el"><h3>코드</h3>
            <div class="lb-el-row"><select class="input" id="lb-sym" aria-label="코드 종류">${[['code128', 'Code 128 바코드'], ['ean13', 'EAN-13 (상품 바코드 13자리)'], ['qr', 'QR 코드'], ['none', '코드 없음']].map(([k, v]) => `<option value="${k}" ${D().code.sym === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
              <input class="input" id="lb-code" data-f="code" value="${esc(D().code.value)}" aria-label="코드에 넣을 값" placeholder="{{바코드}}"></div>
            <label class="check-label"><input type="checkbox" class="check" id="lb-human" ${D().code.human ? 'checked' : ''}> 바코드 아래에 숫자·글자 표시</label></div>
          ${['top', 'bottom'].map((k) => `<div class="lb-el"><h3>${k === 'top' ? '위쪽 글자' : '아래쪽 글자'}</h3>
            <textarea class="input" rows="2" data-f="${k}" aria-label="${k === 'top' ? '위쪽' : '아래쪽'} 글자" placeholder="비우면 표시 안 함">${esc(D()[k].text)}</textarea>
            <div class="lb-fmt"><label>크기<input class="input" type="number" min="4" max="40" step="0.5" data-fmt="${k}.size" value="${D()[k].size}"><span>pt</span></label>
              <label>최대<input class="input" type="number" min="1" max="6" data-fmt="${k}.lines" value="${D()[k].lines}"><span>줄</span></label>
              <button type="button" class="btn btn-icon lb-bold ${D()[k].bold ? 'on' : ''}" data-bold="${k}" aria-pressed="${D()[k].bold}" aria-label="굵게" title="굵게">가</button>
              <div class="seg-toggle" role="group" aria-label="정렬">${[['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']].map(([a, l]) => `<button type="button" data-align="${k}.${a}" aria-pressed="${D()[k].align === a}" class="${D()[k].align === a ? 'on' : ''}">${l}</button>`).join('')}</div></div></div>`).join('')}
          <div class="lb-save"><input class="input" id="lb-tpl-name" placeholder="템플릿 이름 (예: 매장 가격표)" aria-label="템플릿 이름" maxlength="60" value="${esc(templates.find((t) => t.id === o.tplId)?.name || '')}">
            <div class="lb-save-btns"><button type="button" class="btn" id="lb-save-new">새 템플릿으로 저장</button><button type="button" class="btn btn-primary" id="lb-save" ${o.tplId ? '' : 'hidden'}>이 템플릿에 덮어쓰기</button></div></div></section>
      <section class="card lb-prev-card"><h2 class="h3">미리보기 <span class="muted fs-sm fw-4" id="lb-pages"></span></h2>
        <div class="lb-one" id="lb-one"></div><p class="muted fs-sm lb-hint" id="lb-hint"></p><div class="lb-preview" id="lb-preview" role="group" aria-label="용지 미리보기 — 화살표로 칸을 옮기고 Enter로 시작 칸을 고릅니다"></div></section>
    </div>`;
  const L0 = () => labelLayout(o);
  const per = () => Math.max(1, L0().cols * L0().rows);
  const skipNow = () => (o.mode === 'thermal' ? 0 : Math.min(o.skip || 0, per() - 1));
  // ---- 용지 영역 ----
  const paperOptions = () => {
    const list = LABEL_PAPERS.filter((x) => matchText([x.name, x.maker, x.paper, `${x.cols * x.rows}칸`, `${x.lw}x${x.lh}`, `${x.lw}×${x.lh}`], paperQ));
    return [...new Set(list.map((x) => x.maker))].map((m) => `<optgroup label="${esc(m)}">${list.filter((x) => x.maker === m).map((x) =>
      `<option value="${x.id}" ${o.paper === x.id ? 'selected' : ''}>${esc(x.name)} · ${x.paper} · ${x.cols * x.rows}칸 · ${x.lw}×${x.lh}mm</option>`).join('')}</optgroup>`).join('');
  };
  const paperInfo = () => { const L = L0(); return `${L.name} — ${L.paper} 용지 한 장에 ${L.cols}×${L.rows}\u00a0=\u00a0${L.cols * L.rows}칸, 라벨\u00a0${L.lw}×${L.lh}mm`; };
  const drawPaper = () => {
    const box = $('#lb-paper', R);
    if (o.mode === 'sheet') {
      box.innerHTML = `<div class="search-box">${icon('search')}<input class="input" id="lb-paper-q" placeholder="품번·크기로 찾기 (예: 3102, 47×26.9, Avery)" value="${esc(paperQ)}" aria-label="라벨 용지 찾기"></div>
        <select class="input lb-paper-list" id="lb-paper-sel" size="8" aria-label="라벨 용지">${paperOptions()}</select>
        <p class="lb-paper-info" id="lb-paper-info">${esc(paperInfo())}</p>`;
      $('#lb-paper-q', box).oninput = debounce((e) => {
        paperQ = e.target.value.trim();
        const sel = $('#lb-paper-sel', box); sel.innerHTML = paperOptions() || '<option disabled>찾는 용지가 없습니다. 사용자 정의로 직접 입력하세요.</option>';
      }, 120);
      $('#lb-paper-sel', box).onchange = (e) => { if (!LABEL_PAPERS.some((x) => x.id === e.target.value)) return; o.paper = e.target.value; o.skip = 0; save(); $('#lb-paper-info', box).textContent = paperInfo(); refresh(); };
      $('#lb-paper-sel', box).querySelector('option:checked')?.scrollIntoView({ block: 'nearest' });
    } else if (o.mode === 'thermal') {
      box.innerHTML = `<div class="lb-chips" role="group" aria-label="자주 쓰는 라벨 크기">${THERMAL_SIZES.map(([w, h]) => { const on = +o.tw === w && +o.th === h;
          return `<button type="button" class="pk-chip ${on ? 'on' : ''}" data-tsize="${w}x${h}" aria-pressed="${on}">${w}×${h}</button>`; }).join('')}</div>
        <div class="grid-2"><div class="field"><label for="lb-tw">라벨 너비 (mm)</label><input class="input" type="number" min="10" step="0.5" id="lb-tw" value="${o.tw}"></div>
        <div class="field"><label for="lb-th">라벨 높이 (mm)</label><input class="input" type="number" min="10" step="0.5" id="lb-th" value="${o.th}"></div></div>
        <p class="muted fs-sm">감열지 라벨 프린터는 라벨 1개를 종이 1장으로 인쇄합니다. 인쇄 창의 용지 크기도 같은 크기로 고르세요.</p>`;
      $$('[data-tsize]', box).forEach((b) => (b.onclick = () => { [o.tw, o.th] = b.dataset.tsize.split('x').map(Number); save(); drawPaper(); refresh(); }));
      $('#lb-tw', box).oninput = (e) => { o.tw = Math.max(10, +e.target.value || 50); save(); refresh(); };
      $('#lb-th', box).oninput = (e) => { o.th = Math.max(10, +e.target.value || 30); save(); refresh(); };
    } else {
      box.innerHTML = `<figure class="lb-diagram">${LB_DIAGRAM}</figure>
        <select class="input" id="lb-from" aria-label="기존 용지 값 불러오기"><option value="">기존 용지 값에서 시작하기…</option>${LABEL_PAPERS.map((x) => `<option value="${x.id}">${esc(x.name)} · ${x.cols * x.rows}칸 · ${x.lw}×${x.lh}mm</option>`).join('')}</select>
        <div class="dim-grid">${PAPER_FIELDS.map(([k, l, u]) => `<div class="dim-f"><label for="lb-c-${k}">${l}</label><div class="pf-money mm"><input class="input" id="lb-c-${k}" type="number" inputmode="decimal" step="${u === '개' ? 1 : 0.1}" min="${u === '개' ? 1 : 0}" data-c="${k}" value="${o.custom[k]}"><span>${u}</span></div></div>`).join('')}</div>
        <p class="field-err" id="lb-custom-err" role="alert">${esc(layoutProblem(L0()))}</p>`;
      $('#lb-from', box).onchange = (e) => { const x = LABEL_PAPERS.find((p) => p.id === e.target.value); if (!x) return; PAPER_FIELDS.forEach(([k]) => { o.custom[k] = x[k]; }); o.skip = 0; save(); drawPaper(); refresh(); };
      $$('[data-c]', box).forEach((i) => (i.oninput = () => { o.custom[i.dataset.c] = +i.value || 0; o.skip = 0; save(); $('#lb-custom-err', R).textContent = layoutProblem(L0()); refresh(); }));
    }
  };
  // ---- 디자인 ----
  const sample = () => { for (const id of S.labelSel.keys()) { const p = S.products.find((x) => x.id === id); if (p) return p; }
    return S.products[0] || { name: '제품명 예시', sku: 'SKU-0001', barcode: '8801234567893', price: 5900, cost: 3000, total: 12, attrs: {} }; };
  const drawDesigns = () => {
    const p = sample();
    $('#lb-designs', R).innerHTML = LABEL_DESIGNS.map((d) => `<button type="button" class="lb-design ${D().key === d.key ? 'on' : ''}" data-design="${d.key}" aria-pressed="${D().key === d.key}" aria-label="${d.kind} — ${d.name}">
      <span class="lb-thumb" aria-hidden="true"><span class="label">${labelInnerHTML(p, d, toks)}</span></span><span class="lb-design-name"><small>${d.kind}</small>${d.name}</span></button>`).join('');
  };
  const syncFields = () => {
    $('#lb-sym', R).value = D().code.sym; $('#lb-code', R).value = D().code.value; $('#lb-human', R).checked = D().code.human;
    $('#lb-code', R).disabled = D().code.sym === 'none'; $('#lb-human', R).disabled = D().code.sym === 'none' || D().code.sym === 'qr';
    for (const k of ['top', 'bottom']) {
      $(`[data-f="${k}"]`, R).value = D()[k].text;
      $(`[data-fmt="${k}.size"]`, R).value = D()[k].size; $(`[data-fmt="${k}.lines"]`, R).value = D()[k].lines;
      const b = $(`[data-bold="${k}"]`, R); b.classList.toggle('on', !!D()[k].bold); b.setAttribute('aria-pressed', !!D()[k].bold);
      $$(`[data-align^="${k}."]`, R).forEach((x) => { const on = x.dataset.align.split('.')[1] === D()[k].align; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    }
  };
  const edited = () => { D().key = 'custom'; save(); drawDesigns(); refresh(); };
  // ---- 인쇄할 목록과 페이지 ----
  const queue = () => { const q = []; for (const [id, n] of S.labelSel) { const p = S.products.find((x) => x.id === id); if (p) for (let i = 0; i < n; i++) q.push(p); } return q; };
  const buildPages = (preview) => {
    const L = L0(), n = per(), skip = skipNow();
    const items = [...Array(skip).fill(null), ...queue()];
    const pages = [];
    for (let i = 0; i < Math.max(items.length, 1); i += n) pages.push(items.slice(i, i + n));
    const cell = (i) => `left:calc(var(--mm)*${L.left + (i % L.cols) * (L.lw + L.gx)});top:calc(var(--mm)*${L.top + Math.floor(i / L.cols) * (L.lh + L.gy)});width:calc(var(--mm)*${L.lw});height:calc(var(--mm)*${L.lh})`;
    const html = (preview ? pages.slice(0, 1) : pages).map((pg, pi) => `<div class="lb-page" style="width:calc(var(--mm)*${L.pw});height:calc(var(--mm)*${L.ph})">
      <div class="lb-shift" style="transform:translate(calc(var(--mm)*${+o.dx || 0}),calc(var(--mm)*${+o.dy || 0}))">${Array.from({ length: preview ? n : pg.length }, (_, i) => {
        const p = pg[i], skipped = pi === 0 && i < skip;
        const pick = preview && o.mode !== 'thermal' ? `data-cell="${i}" role="button" tabindex="${i === skip ? 0 : -1}" aria-label="${i + 1}번째 칸부터 인쇄${i === skip ? ' (지금 시작 칸)' : ''}"` : '';
        return `<div class="label ${p ? '' : skipped ? 'blank' : 'empty'}" style="${cell(i)}" ${pick}>${p ? labelInnerHTML(p, D(), toks) : ''}</div>`;
      }).join('')}</div></div>`).join('');
    return { html, count: pages.length, L };
  };
  // 코드를 만들 수 없는 제품 (예: EAN-13 검사 숫자 틀림, Code 128에 한글)
  const codeProblems = () => { const seen = new Set(), bad = [];
    for (const p of queue()) { if (seen.has(p.id)) continue; seen.add(p.id); const c = labelCode(fillTokens(D().code.value, p, toks), D().code.sym); if (c.err) bad.push([p, c.err]); }
    return bad; };
  const refresh = () => {
    const box = $('#lb-preview', R), one = $('#lb-one', R), L = L0(), prob = layoutProblem(L), total = queue().length;
    $('#lb-total', R).textContent = total ? `· 라벨 ${fmtNum(total)}장` : '';
    if (prob) { box.innerHTML = `<div class="empty">${esc(prob)}</div>`; one.innerHTML = ''; $('#lb-hint', R).textContent = ''; $('#lb-pages', R).textContent = ''; return; }
    if (o.mode === 'thermal') one.innerHTML = '';
    else { // 라벨 하나를 크게: 글자·바코드가 잘리는지 확인용
      const k1 = Math.min(((one.clientWidth || 300) - 2) / L.lw, 150 / L.lh, 9);
      one.innerHTML = `<div class="lb-one-box" aria-hidden="true" style="--mm:${k1}px"><div class="label" style="width:calc(var(--mm)*${L.lw});height:calc(var(--mm)*${L.lh})">${labelInnerHTML(queue()[0] || sample(), D(), toks)}</div></div>
        <div class="lb-one-cap">라벨 1칸 확대 · 실제 ${L.lw}×${L.lh}mm${total ? '' : ' · 예시 제품'}</div>`;
    }
    const k = Math.min(((box.clientWidth || 360) - 24) / L.pw, 560 / L.ph, 8);
    box.style.setProperty('--mm', `${k}px`);
    const r = buildPages(true);
    box.innerHTML = r.html;
    $('#lb-pages', R).textContent = total ? `· ${o.mode === 'thermal' ? `종이 ${fmtNum(total)}장` : `용지 ${fmtNum(r.count)}장`}${r.count > 1 ? ' 중 첫 장' : ''}` : '';
    const hint = $('#lb-hint', R);
    if (!total) hint.textContent = '인쇄할 제품을 고르세요. 제품마다 매수를 정하거나 [한 장]을 누르면 용지 한 장을 그 제품으로 채웁니다.';
    else if (o.mode === 'thermal') hint.textContent = '라벨 1개가 종이 1장으로 인쇄됩니다.';
    else hint.innerHTML = `이미 쓴 칸이 있는 용지라면, 인쇄를 시작할 칸을 누르세요.${skipNow() ? ` 지금은 <b>${skipNow() + 1}번째 칸</b>부터 인쇄합니다. <button type="button" class="text-btn" id="lb-skip-reset">처음 칸부터</button>` : ''}`;
    const bad = codeProblems();
    if (bad.length) hint.insertAdjacentHTML('beforeend', `<span class="lb-warn" role="status">${icon('alert')} 제품 ${bad.length}개는 코드를 만들 수 없습니다 — ${esc(bad[0][0].name)}: ${esc(bad[0][1])}</span>`);
  };
  const drawList = () => {
    const list = S.products.filter((p) => matchProduct(p, qy)), thermal = o.mode === 'thermal';
    $('#lb-fill-all', R).hidden = thermal;
    $('#lb-list', R).innerHTML = list.map((p) => `
      <div class="pick-row"><input type="checkbox" class="check" id="lb-ck-${p.id}" data-id="${p.id}" ${S.labelSel.has(p.id) ? 'checked' : ''}><label class="grow" for="lb-ck-${p.id}"><span class="lb-pname">${esc(p.name)}</span><span class="muted fs-xs lb-pcode">${esc(p.barcode || p.sku)}</span></label>
      <input class="input lb-n" type="number" min="1" inputmode="numeric" data-n="${p.id}" aria-label="${esc(p.name)} 인쇄 매수" value="${S.labelSel.get(p.id) || 1}">
      ${thermal ? '' : `<button type="button" class="btn btn-sm lb-fill" data-fill="${p.id}" title="이 제품 라벨로 용지 한 장을 채웁니다">한 장</button>`}</div>`).join('') || `<div class="empty">${S.products.length ? '검색 결과가 없습니다.' : '등록된 제품이 없습니다.'}</div>`;
    refresh();
  };
  // ---- 이벤트: 제품 ----
  $('#lb-q', R).oninput = debounce((e) => { qy = e.target.value.trim(); drawList(); }, 120);
  const setQty = (id, n, check = true) => {
    S.labelSel.set(id, n);
    const inp = $(`[data-n="${id}"]`, R); if (inp && +inp.value !== n) inp.value = n;
    if (check) { const c = $(`[data-id="${id}"]`, R); if (c) c.checked = true; }
  };
  $('#lb-list', R).addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.id) { const id = +t.dataset.id; t.checked ? setQty(id, Math.max(1, Math.round(+$(`[data-n="${id}"]`, R).value) || 1)) : S.labelSel.delete(id); drawDesigns(); refresh(); }
    else if (t.dataset.n) { const n = Math.max(1, Math.round(+t.value) || 1); t.value = n; }
  });
  $('#lb-list', R).addEventListener('input', (e) => { // 매수를 바꾸면 그 제품을 자동으로 고름
    const t = e.target; if (!t.dataset.n || t.value === '') return;
    const n = Math.max(1, Math.round(+t.value) || 1), id = +t.dataset.n, was = S.labelSel.has(id);
    setQty(id, n); if (!was) drawDesigns(); refresh();
  });
  $('#lb-list', R).addEventListener('click', (e) => {
    const b = e.target.closest('[data-fill]'); if (!b) return;
    const id = +b.dataset.fill, others = [...S.labelSel.keys()].some((k) => k !== id);
    const n = per() - (others ? 0 : skipNow()); // 이 제품만 인쇄하면, 건너뛴 칸을 빼고 남은 칸을 채움
    const was = S.labelSel.has(id); setQty(id, n); if (!was) drawDesigns(); refresh();
    toast(`${b.closest('.pick-row').querySelector('.lb-pname').textContent} ${n}장 — 용지 한 장을 채웁니다.`);
  });
  $('#lb-fill-all', R).onclick = () => {
    if (!S.labelSel.size) return toast('먼저 인쇄할 제품을 고르세요.', true);
    o.skip = 0; save();
    for (const id of S.labelSel.keys()) setQty(id, per(), false);
    refresh(); toast(`제품마다 ${per()}장씩, 용지 ${S.labelSel.size}장을 채웁니다.`);
  };
  $('#lb-clear', R).onclick = () => { S.labelSel.clear(); drawList(); drawDesigns(); };
  // ---- 이벤트: 용지 ----
  $$('[data-mode]', R).forEach((b) => (b.onclick = () => {
    if (o.mode === b.dataset.mode) return;
    o.mode = b.dataset.mode; o.skip = 0; save();
    $$('[data-mode]', R).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    drawPaper(); drawList();
  }));
  const pickCell = (c) => { o.skip = +c.dataset.cell; save(); refresh(); $(`[data-cell="${o.skip}"]`, R)?.focus(); };
  $('#lb-preview', R).addEventListener('click', (e) => { const c = e.target.closest('[data-cell]'); if (c) pickCell(c); });
  $('#lb-preview', R).addEventListener('keydown', (e) => {
    const c = e.target.closest('[data-cell]'); if (!c) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return pickCell(c); }
    const i = +c.dataset.cell, cols = L0().cols, n = per();
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - cols, ArrowDown: i + cols, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const nx = $(`[data-cell="${Math.max(0, Math.min(n - 1, to))}"]`, R); if (!nx) return;
    c.tabIndex = -1; nx.tabIndex = 0; nx.focus();
  });
  $('#lb-hint', R).addEventListener('click', (e) => { if (e.target.id === 'lb-skip-reset') { o.skip = 0; save(); refresh(); } });
  ['dx', 'dy'].forEach((k) => ($(`#lb-${k}`, R).oninput = (e) => { o[k] = Math.max(-20, Math.min(20, +e.target.value || 0)); save(); refresh(); }));
  // ---- 이벤트: 디자인 ----
  $('#lb-designs', R).onclick = (e) => {
    const b = e.target.closest('[data-design]'); if (!b) return;
    o.design = JSON.parse(JSON.stringify(LABEL_DESIGNS.find((d) => d.key === b.dataset.design)));
    syncFields(); save(); drawDesigns(); refresh();
  };
  R.addEventListener('focusin', (e) => { if (e.target.matches('[data-f]')) lastField = e.target; });
  $('.lb-tokens', R).onclick = (e) => {
    const b = e.target.closest('[data-tok]'); if (!b) return;
    const f = lastField && !lastField.disabled ? lastField : $('[data-f="top"]', R), ins = `{{${b.dataset.tok}}}`;
    const s = f.selectionStart ?? f.value.length, en = f.selectionEnd ?? f.value.length;
    f.value = f.value.slice(0, s) + ins + f.value.slice(en); f.focus(); f.setSelectionRange(s + ins.length, s + ins.length);
    f.dispatchEvent(new Event('input', { bubbles: true }));
  };
  R.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.f === 'code') { D().code.value = t.value; edited(); }
    else if (t.dataset.f) { D()[t.dataset.f].text = t.value; edited(); }
    else if (t.dataset.fmt && t.value !== '') { const [k, f] = t.dataset.fmt.split('.'); D()[k][f] = f === 'lines' ? Math.max(1, Math.min(6, Math.round(+t.value) || 1)) : Math.max(4, Math.min(40, +t.value || 8)); edited(); }
  });
  $('#lb-sym', R).onchange = (e) => {
    D().code.sym = e.target.value;
    if (e.target.value === 'qr') D().code.human = false;
    else if (e.target.value !== 'none' && !D().code.value) D().code.value = '{{바코드}}';
    syncFields(); edited();
  };
  $('#lb-human', R).onchange = (e) => { D().code.human = e.target.checked; edited(); };
  R.addEventListener('click', (e) => {
    const bb = e.target.closest('[data-bold]');
    if (bb) { const k = bb.dataset.bold; D()[k].bold = !D()[k].bold; syncFields(); edited(); return; }
    const ab = e.target.closest('[data-align]');
    if (ab) { const [k, a] = ab.dataset.align.split('.'); D()[k].align = a; syncFields(); edited(); }
  });
  // ---- 템플릿 ----
  const tplData = () => ({ mode: o.mode, paper: o.paper, tw: o.tw, th: o.th, custom: o.custom, dx: o.dx, dy: o.dy, design: o.design });
  $('#lb-tpl', R).onchange = (e) => {
    const t = templates.find((x) => x.id === +e.target.value);
    if (!t) { o.tplId = null; save(); return pageLabels(el); }
    Object.assign(o, LABEL_DEFAULT(), JSON.parse(JSON.stringify(t.data)), { tplId: t.id, skip: 0 });
    if (!o.design || !o.design.code) o.design = LABEL_DEFAULT().design;
    save(); pageLabels(el);
  };
  const saveTpl = async (asNew, btn) => {
    const inp = $('#lb-tpl-name', R), name = inp.value.trim();
    if (!name) return fieldError(inp, '템플릿 이름을 입력하세요.');
    const prob = layoutProblem(L0()); if (prob) return toast(prob, true);
    if (asNew && templates.some((t) => t.name === name)) return fieldError(inp, '같은 이름의 템플릿이 있습니다. 덮어쓰려면 그 템플릿을 고른 뒤 [이 템플릿에 덮어쓰기]를 누르세요.');
    btn.disabled = true;
    try {
      const t = asNew || !o.tplId ? await tapi('POST', '/label-templates', { name, data: tplData() }) : await tapi('PUT', `/label-templates/${o.tplId}`, { name, data: tplData() });
      o.tplId = t.id; save(); toast(`'${name}' 템플릿을 저장했습니다. 팀원도 쓸 수 있습니다.`); pageLabels(el);
    } catch (err) { btn.disabled = false; errToast(err); }
  };
  $('#lb-save-new', R).onclick = (e) => saveTpl(true, e.currentTarget);
  $('#lb-save', R).onclick = (e) => saveTpl(false, e.currentTarget);
  $('#lb-tpl-del', R).onclick = async () => {
    const t = templates.find((x) => x.id === o.tplId); if (!t) return;
    if (!(await confirmBox(`'${esc(t.name)}' 템플릿을 삭제할까요? 팀원 모두에게서 사라집니다.`, { ok: '삭제', danger: true }))) return;
    try { await tapi('DELETE', `/label-templates/${t.id}`); o.tplId = null; save(); toast('템플릿을 삭제했습니다.'); pageLabels(el); } catch (err) { errToast(err); }
  };
  // ---- 인쇄 ----
  $('#lb-print', R).onclick = async () => {
    if (!queue().length) return toast('인쇄할 제품을 고르세요.', true);
    const prob = layoutProblem(L0()); if (prob) return toast(prob, true);
    const bad = codeProblems();
    if (bad.length && !(await confirmBox(`<b>제품 ${bad.length}개</b>는 코드를 만들 수 없어 코드 자리가 비어서 인쇄됩니다.<br>${bad.slice(0, 3).map(([p, e]) => `· ${esc(p.name)}: ${esc(e)}`).join('<br>')}${bad.length > 3 ? '<br>…' : ''}<br><br>코드 종류를 바꾸거나 제품의 바코드 값을 고친 뒤 인쇄하는 것이 좋습니다.`, { ok: '그래도 인쇄' }))) return;
    const r = buildPages(false);
    let area = $('#print-area'); if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    area.innerHTML = `<style>@page { size: ${r.L.pw}mm ${r.L.ph}mm; margin: 0; }</style>${r.html}`;
    window.print();
  };
  drawPaper(); drawDesigns(); syncFields(); drawList();
  if (S.lbResize) window.removeEventListener('resize', S.lbResize);
  S.lbResize = debounce(() => { if (R.isConnected) refresh(); else { window.removeEventListener('resize', S.lbResize); S.lbResize = null; } }, 150);
  window.addEventListener('resize', S.lbResize);
}


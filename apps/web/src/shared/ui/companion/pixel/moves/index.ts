import type { PixelMove } from "../pixelMove";
import { anBongNgo } from "./anBongNgo";
import { aoChoang } from "./aoChoang";
import { camCo } from "./camCo";
import { camMicroRun } from "./camMicroRun";
import { chao } from "./chao";
import { chongNanh } from "./chongNanh";
import { diBo } from "./diBo";
import { doMat } from "./doMat";
import { docSach } from "./docSach";
import { donDep } from "./donDep";
import { giaNgu } from "./giaNgu";
import { gioBang } from "./gioBang";
import { gioBangNguoc } from "./gioBangNguoc";
import { goBai } from "./goBai";
import { heoRu } from "./heoRu";
import { hongChuyen } from "./hongChuyen";
import { kinhDen } from "./kinhDen";
import { kinhRoi } from "./kinhRoi";
import { leLuoi } from "./leLuoi";
import { ngoiCung } from "./ngoiCung";
import { ngu } from "./ngu";
import { nhayCang } from "./nhayCang";
import { nhayMat } from "./nhayMat";
import { nhayVap } from "./nhayVap";
import { nhechMep } from "./nhechMep";
import { nhunNhay } from "./nhunNhay";
import { omGoiMayMua } from "./omGoiMayMua";
import { romRom } from "./romRom";
import { thaTim } from "./thaTim";
import { thoiTraBong } from "./thoiTraBong";
import { uongTra } from "./uongTra";
import { voTayCham } from "./voTayCham";
import { vuonVai } from "./vuonVai";
import { xoayGiayMau } from "./xoayGiayMau";

/**
 * Every Lá pixel move (34 total, one file each in this folder; the budget test checks both agree).
 * The 4 week-2 trial moves stay first so CompanionLabPage keeps its original default selection.
 * Group counts: vui=6, tu-hong-viec=4, nhay=10 (no `luom`), ngoi-cung=4, viec-nho=6, hoc=4.
 */
export const PIXEL_MOVES: readonly PixelMove[] = [
  // Original 4 week-2 trial moves
  chao,
  ngoiCung,
  kinhRoi,
  uongTra,
  // vui (+5 = 6)
  nhayCang,
  xoayGiayMau,
  nhunNhay,
  thaTim,
  camCo,
  // tu-hong-viec (+3 = 4)
  gioBangNguoc,
  nhayVap,
  thoiTraBong,
  // nhay (10, no luom)
  nhechMep,
  hongChuyen,
  anBongNgo,
  kinhDen,
  gioBang,
  giaNgu,
  leLuoi,
  chongNanh,
  voTayCham,
  nhayMat,
  // ngoi-cung (+3 = 4)
  omGoiMayMua,
  heoRu,
  romRom,
  // viec-nho (+5 = 6)
  donDep,
  goBai,
  vuonVai,
  ngu,
  diBo,
  // hoc (4)
  docSach,
  camMicroRun,
  doMat,
  aoChoang,
];

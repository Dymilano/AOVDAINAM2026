/**
 * ============================================================================
 * DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — GOOGLE DRIVE STORAGE BRIDGE
 *
 * HƯỚNG DẪN TRIỂN KHAI (60 GIÂY):
 * 1. Tạo thư mục gốc trên Google Drive, copy ID thư mục dán vào ROOT_FOLDER_ID.
 * 2. Mở https://script.google.com -> Dự án mới -> Dán toàn bộ code -> Lưu.
 * 3. Triển khai (Deploy) -> Tùy chọn triển khai mới -> Ứng dụng web (Web app):
 *    - Thực thi dưới tên: Tôi (Me)
 *    - Người có quyền truy cập: Bất kỳ ai (Anyone)
 *    - Cấp quyền Google Drive & Google Sheets khi Google hỏi.
 * 4. Copy URL Web App dán vào Cài đặt hệ thống -> Lưu trữ Google Drive.
 * ============================================================================
 */

var ROOT_FOLDER_ID = 'THAY_ID_THU_MUC_GOOGLE_DRIVE_TAI_DAY';
var SUBFOLDER_PROOFS   = '01_Anh_Tong_Ket_Tran_Dau';
var SUBFOLDER_EVIDENCE = '02_Anh_Bang_Chung_Xu_Phat';
var SUBFOLDER_DATA     = '03_Data_Giai_Lien_Quan';
var LIVE_STATE_FILE    = 'DAINAM_GAMES_2026_AOV_LIVE_STATE.json';
var LIVE_SHEET_NAME    = 'DAINAM_GAMES_2026_AOV_TONG_HOP';

function testSetupDriveAndSheets() {
  var root = getRootStorageFolder();
  getOrCreateSubfolder(root, SUBFOLDER_PROOFS);
  getOrCreateSubfolder(root, SUBFOLDER_EVIDENCE);
  var dataFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
  var ss = getOrCreateSpreadsheetInFolder(dataFolder, LIVE_SHEET_NAME);
  Logger.log('Thư mục gốc Drive: ' + root.getName() + ' -> ' + root.getUrl());
  Logger.log('Google Trang tính: ' + ss.getUrl());
  return { ok: true, folderUrl: root.getUrl(), sheetUrl: ss.getUrl() };
}

function getOrCreateSpreadsheetInFolder(dataFolder, sheetTitle) {
  if (!dataFolder) dataFolder = getOrCreateSubfolder(getRootStorageFolder(), SUBFOLDER_DATA);
  if (!sheetTitle) sheetTitle = LIVE_SHEET_NAME;
  var it = dataFolder.getFilesByName(sheetTitle);
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS) {
      return SpreadsheetApp.openById(f.getId());
    }
  }
  var ss = SpreadsheetApp.create(sheetTitle);
  DriveApp.getFileById(ss.getId()).moveTo(dataFolder);
  return ss;
}

function writeSheetsWorkbook(dataFolder, sheetsList) {
  var ss = getOrCreateSpreadsheetInFolder(dataFolder, LIVE_SHEET_NAME);
  var keepIds = {};
  for (var i = 0; i < sheetsList.length; i++) {
    var item = sheetsList[i] || {};
    var tabName = String(item.title || ('Sheet_' + (i + 1))).slice(0, 90);
    var rows = Array.isArray(item.rows) && item.rows.length ? item.rows : [['Chưa có dữ liệu']];
    var maxCols = 1;
    for (var r = 0; r < rows.length; r++) {
      if (Array.isArray(rows[r]) && rows[r].length > maxCols) maxCols = rows[r].length;
    }
    var padded = [];
    for (var r2 = 0; r2 < rows.length; r2++) {
      var row = Array.isArray(rows[r2]) ? rows[r2].slice() : [rows[r2]];
      while (row.length < maxCols) row.push('');
      padded.push(row);
    }
    var sh = ss.getSheetByName(tabName);
    if (!sh) sh = ss.insertSheet(tabName);
    sh.clear();
    sh.getRange(1, 1, padded.length, maxCols).setValues(padded);
    sh.setFrozenRows(1);
    var hdr = sh.getRange(1, 1, 1, maxCols);
    hdr.setFontWeight('bold');
    hdr.setBackground('#0f172a');
    hdr.setFontColor('#fbbf24');
    try { sh.autoResizeColumns(1, maxCols); } catch (eResize) {}
    keepIds[sh.getSheetId()] = true;
  }
  var allSheets = ss.getSheets();
  for (var s = 0; s < allSheets.length; s++) {
    if (!keepIds[allSheets[s].getSheetId()] && ss.getSheets().length > 1) {
      ss.deleteSheet(allSheets[s]);
    }
  }
  return ss;
}

function getRootStorageFolder() {
  if (ROOT_FOLDER_ID && ROOT_FOLDER_ID !== 'THAY_ID_THU_MUC_GOOGLE_DRIVE_TAI_DAY') {
    return DriveApp.getFolderById(ROOT_FOLDER_ID);
  }
  var it = DriveApp.getRootFolder().getFoldersByName('DAINAM_GAMES_2026_AOV_STORAGE');
  if (it.hasNext()) return it.next();
  return DriveApp.getRootFolder().createFolder('DAINAM_GAMES_2026_AOV_STORAGE');
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSubfolder(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function trashExistingByPrefix(folder, prefix) {
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (f.getName().indexOf(prefix) === 0) f.setTrashed(true);
  }
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    var root = getRootStorageFolder();
    if (action === 'load_state') {
      var dataFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var it = dataFolder.getFilesByName(LIVE_STATE_FILE);
      if (!it.hasNext()) return jsonResponse({ ok: false, error: 'Chưa có file dữ liệu trên Google Drive.' });
      return jsonResponse({ ok: true, stateJson: it.next().getBlob().getDataAsString('UTF-8') });
    }
    return jsonResponse({ ok: true, service: 'DAINAM_2026_AOV_DRIVE_BRIDGE', folderName: root.getName(), folderId: ROOT_FOLDER_ID });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || '';
    var root = getRootStorageFolder();

    if (action === 'ping') {
      return jsonResponse({ ok: true, folderName: root.getName(), folderId: ROOT_FOLDER_ID });
    }

    if (action === 'upload_image') {
      var category = body.category === 'evidence' ? SUBFOLDER_EVIDENCE : SUBFOLDER_PROOFS;
      var folder = getOrCreateSubfolder(root, category);
      var dataUrl = String(body.dataUrl || '');
      var match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return jsonResponse({ ok: false, error: 'Dữ liệu ảnh base64 không hợp lệ.' });
      var mimeType = match[1] || 'image/jpeg';
      var bytes = Utilities.base64Decode(match[2]);
      var ext = mimeType.indexOf('png') >= 0 ? '.png' : '.jpg';
      var baseName = String(body.fileName || ('AOV_' + Date.now())).replace(/[^\w\-\.\u00C0-\u024F\u1E00-\u1EFF ]+/g, '_');
      if (baseName.toLowerCase().slice(-4) !== ext) baseName += ext;
      if (body.replacePrefix) trashExistingByPrefix(folder, String(body.replacePrefix));

      var file = folder.createFile(Utilities.newBlob(bytes, mimeType, baseName));
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      var fid = file.getId();
      return jsonResponse({
        ok: true,
        fileId: fid,
        fileName: baseName,
        imageUrl: 'https://lh3.googleusercontent.com/d/' + fid + '=w1600',
        driveUrl: 'https://drive.google.com/file/d/' + fid + '/view'
      });
    }

    if (action === 'delete_file') {
      if (body.fileId) {
        try { DriveApp.getFileById(String(body.fileId)).setTrashed(true); } catch (delErr) {}
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'save_state') {
      var dataFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var jsonStr = typeof body.stateJson === 'string' ? body.stateJson : JSON.stringify(body.state || {}, null, 2);
      var existing = dataFolder.getFilesByName(LIVE_STATE_FILE);
      var liveFile = existing.hasNext() ? existing.next() : null;
      if (liveFile) liveFile.setContent(jsonStr);
      else liveFile = dataFolder.createFile(LIVE_STATE_FILE, jsonStr, 'application/json');

      var snapName = null;
      if (body.createSnapshot) {
        var stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss');
        snapName = 'BACKUP_AOV_2026_' + stamp + '.json';
        dataFolder.createFile(snapName, jsonStr, 'application/json');
      }
      return jsonResponse({
        ok: true,
        liveFileId: liveFile.getId(),
        snapshotName: snapName,
        folderUrl: dataFolder.getUrl(),
        savedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm:ss dd/MM/yyyy')
      });
    }

    if (action === 'export_full_drive_sheets') {
      var expFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var expJsonStr = typeof body.stateJson === 'string' ? body.stateJson : JSON.stringify(body.state || {}, null, 2);
      var expExisting = expFolder.getFilesByName(LIVE_STATE_FILE);
      var expLive = expExisting.hasNext() ? expExisting.next() : null;
      if (expLive) expLive.setContent(expJsonStr);
      else expLive = expFolder.createFile(LIVE_STATE_FILE, expJsonStr, 'application/json');

      var expStamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss');
      var expSnapName = 'BACKUP_AOV_2026_' + expStamp + '.json';
      var expSnapFile = expFolder.createFile(expSnapName, expJsonStr, 'application/json');

      var sheetsList = Array.isArray(body.sheets) ? body.sheets : [];
      var ss = writeSheetsWorkbook(expFolder, sheetsList);
      return jsonResponse({
        ok: true,
        liveFileId: expLive.getId(),
        snapshotName: expSnapName,
        jsonUrl: expSnapFile.getUrl(),
        sheetId: ss.getId(),
        sheetUrl: ss.getUrl(),
        folderUrl: root.getUrl(),
        savedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm:ss dd/MM/yyyy')
      });
    }

    if (action === 'load_state') {
      var dFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var itFile = dFolder.getFilesByName(LIVE_STATE_FILE);
      if (!itFile.hasNext()) return jsonResponse({ ok: false, error: 'Chưa có file dữ liệu trên Drive.' });
      return jsonResponse({ ok: true, stateJson: itFile.next().getBlob().getDataAsString('UTF-8') });
    }

    return jsonResponse({ ok: false, error: 'Action không hỗ trợ: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

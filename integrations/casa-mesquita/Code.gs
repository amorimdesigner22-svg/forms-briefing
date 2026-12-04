function configurar() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty("PASTA_ID")) p.setProperty("PASTA_ID", DriveApp.createFolder("Briefings Casa Mesquita").getId());
  if (!p.getProperty("TOKEN")) p.setProperty("TOKEN", Utilities.getUuid() + Utilities.getUuid());
  MailApp.getRemainingDailyQuota();
}

function doPost(e) {
  const reply = status => ContentService.createTextOutput(JSON.stringify({status})).setMimeType(ContentService.MimeType.JSON);
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty("TOKEN");
  let input;
  try { input = JSON.parse(e.postData.contents); } catch (_) { return reply("invalid"); }
  if (!token || !input || input.token !== token) return reply("unauthorized");
  const data = input.data;
  if (!data || !/^[a-z0-9]{10,32}$/.test(data.id) || !Array.isArray(data.respostas)) return reply("invalid");
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply("busy");
  try {
    const folder = DriveApp.getFolderById(p.getProperty("PASTA_ID"));
    const filename = "Briefing Casa Mesquita - " + data.id + ".pdf";
    const files = folder.getFilesByName(filename);
    const file = files.hasNext() ? files.next() : folder.createFile(gerarPdf(data, filename));
    if (file.getDescription() !== "E-mail enviado") {
      MailApp.sendEmail({
        to: "amorimdesigner22@gmail.com",
        subject: "Novo briefing | Casa Mesquita",
        body: "O briefing está em anexo. Cópia no Drive: " + file.getUrl(),
        attachments: [file.getBlob()]
      });
      file.setDescription("E-mail enviado");
    }
    return reply("ok");
  } catch (_) {
    return reply("failed");
  } finally {
    lock.releaseLock();
  }
}

function gerarPdf(data, filename) {
  const escape = value => String(value).replace(/[&<>"]/g, c =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"})[c]
  ).replace(/\r?\n/g, "<br>");
  const date = Utilities.formatDate(new Date(data.enviadoEm), "America/Rio_Branco", "dd/MM/yyyy HH:mm");
  const answers = data.respostas.map(item =>
    "<h2>" + escape(item.pergunta) + "</h2><p>" + escape(item.resposta) + "</p>"
  ).join("");
  const html = '<html><head><meta charset="UTF-8"><style>body{font:14px Arial;color:#31160e}h1{color:#a8330a}h2{font-size:15px;margin:20px 0 4px;page-break-after:avoid}p{margin:0 0 10px;overflow-wrap:anywhere}</style></head><body>' +
    "<h1>Briefing de Marketing | Casa Mesquita</h1><p>Recebido em " + date + " (Rio Branco)</p>" + answers + "</body></html>";
  return Utilities.newBlob(html, "text/html", "briefing.html").getAs(MimeType.PDF).setName(filename);
}

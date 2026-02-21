const express = require("express");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const nodemailer = require("nodemailer");

const app = express();
const PORT = 5000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));
app.use("/report", express.static(path.join(process.cwd(), "playwright-report")));


// ====================== RECORD ======================

app.post("/record", (req, res) => {

  const { id, name, project, url } = req.body;

  if (!id || !name || !project || !url) {
    return res.send("All fields required");
  }

  const testDir = path.join(process.cwd(), "apps", project, "tests");

  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const fileName = `${id}_${name}.spec.js`;
  const filePath = path.join(testDir, fileName);

  const cmd = `npx playwright codegen ${url} --output "${filePath}"`;

  exec(cmd, (err) => {
    if (err) return res.send("Recording Failed");

    let data = [];

    if (fs.existsSync("data/automation.json")) {
      data = JSON.parse(fs.readFileSync("data/automation.json"));
    }

    data.push({
      id,
      name,
      project,
      file: fileName,
      status: "Not Run"
    });

    if (!fs.existsSync("data")) {
      fs.mkdirSync("data");
    }

    fs.writeFileSync("data/automation.json", JSON.stringify(data, null, 2));

    res.send("Recording Completed");
  });
});


// ====================== GET TESTS ======================

app.get("/automation", (req, res) => {

  if (!fs.existsSync("data/automation.json")) {
    return res.json([]);
  }

  res.json(JSON.parse(fs.readFileSync("data/automation.json")));
});


// ====================== RUN ======================

app.post("/run", (req, res) => {

  const { project, files, headed } = req.body;

  if (!files || files.length === 0) {
    return res.send("No tests selected");
  }

  const testPaths = files
    .map(f => `apps/${project}/tests/${f}`)
    .join(" ");

  let cmd = `npx playwright test ${testPaths} --reporter=html`;

  if (headed) cmd += " --headed";

  exec(cmd, (err, stdout) => {

    let data = JSON.parse(fs.readFileSync("data/automation.json"));

    files.forEach(file => {
      const index = data.findIndex(t => t.file === file);
      if (index !== -1) {
        data[index].status = err ? "Failed" : "Passed";
      }
    });

    fs.writeFileSync("data/automation.json", JSON.stringify(data, null, 2));

    res.send(err ? "Some Tests Failed" : "All Tests Passed");
  });
});


// ====================== DELETE ======================

app.post("/delete", (req, res) => {

  const { project, file } = req.body;

  let data = JSON.parse(fs.readFileSync("data/automation.json"));

  data = data.filter(t => t.file !== file);

  fs.writeFileSync("data/automation.json", JSON.stringify(data, null, 2));

  const filePath = path.join(process.cwd(), "apps", project, "tests", file);

  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  res.send("Deleted");
});


// ====================== EMAIL CONFIG ======================

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
auth: {
  user: process.env.EMAIL_USER,
  pass: process.env.EMAIL_PASS
}
  }
});


// ====================== SCHEDULE RUN ======================

app.post("/schedule-run", (req, res) => {

  const { groupedProjects, scheduleTime } = req.body;

  if (!groupedProjects || Object.keys(groupedProjects).length === 0) {
    return res.json({ message: "No test cases selected" });
  }

  const runTime = new Date(scheduleTime + ":00");
  const delay = runTime.getTime() - Date.now();

  if (isNaN(delay) || delay <= 0) {
    return res.json({ message: "Invalid or past time selected" });
  }

  res.json({ message: "Scheduled Successfully" });

  setTimeout(async () => {

    let reportRows = "";

    for (const project in groupedProjects) {

      const files = groupedProjects[project];

      const testPaths = files
        .map(f => `apps/${project}/tests/${f}`)
        .join(" ");

      const cmd = `npx playwright test ${testPaths} --reporter=html`;

      const result = await new Promise(resolve => {
        exec(cmd, (err, stdout) => {

          let passed = 0;
          let failed = 0;

          const passMatch = stdout?.match(/(\d+) passed/);
          const failMatch = stdout?.match(/(\d+) failed/);

          if (passMatch) passed = passMatch[1];
          if (failMatch) failed = failMatch[1];

          resolve({
            project,
            total: files.length,
            passed,
            failed
          });
        });
      });

      reportRows += `
        <tr>
          <td>${result.project}</td>
          <td>${result.total}</td>
          <td style="color:green;font-weight:bold;">${result.passed}</td>
          <td style="color:red;font-weight:bold;">${result.failed}</td>
        </tr>
      `;
    }

    transporter.sendMail({
      from: "automatereport14@gmail.com",
      to: ["kajolpatil76@gmail.com", "kajalpatil1486@gmail.com"],
      subject: "Scheduled Automation Report",
      html: `
        <h2>Automation Execution Report</h2>
        <table border="1" cellpadding="10" cellspacing="0"
          style="border-collapse: collapse; text-align:center; width: 70%;">
          <tr style="background:#f2f2f2;">
            <th>Application Name</th>
            <th>Total Test Cases</th>
            <th>Passed Cases</th>
            <th>Failed Cases</th>
          </tr>
          ${reportRows}
        </table>
        <br/>
        <b>Execution Time:</b> ${new Date().toLocaleString()}
      `
    });

  }, delay);
});


app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
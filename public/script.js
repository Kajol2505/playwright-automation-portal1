let allTests = [];

/* ================= LOAD TESTS ================= */

function loadTests() {
  fetch("/automation")
    .then(res => res.json())
    .then(data => {
      allTests = data;
      populateProjectFilter(data);
      renderTable(data);
      updateStats(data);
    });
}

/* ================= RECORD TEST ================= */

function record() {

  const id = document.getElementById("tcId").value.trim();
  const name = document.getElementById("tcName").value.trim();
  const project = document.getElementById("tcProject").value.trim();
  const url = document.getElementById("tcUrl").value.trim();

  if (!id || !name || !project || !url) {
    alert("All fields required");
    return;
  }

  fetch("/record", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, name, project, url })
  })
    .then(res => res.text())
    .then(msg => {
      alert(msg);
      clearForm();
      loadTests();
    });
}

/* ================= CLEAR FORM ================= */

function clearForm() {
  tcId.value = "";
  tcName.value = "";
  tcProject.value = "";
  tcUrl.value = "";
}

/* ================= POPULATE FILTER ================= */

function populateProjectFilter(data) {

  const select = document.getElementById("projectFilter");

  const projects = [...new Set(data.map(t => t.project))];

  select.innerHTML = `<option value="All">All Projects</option>`;

  projects.forEach(p => {
    select.innerHTML += `<option value="${p}">${p}</option>`;
  });
}

/* ================= RENDER TABLE ================= */

function renderTable(data) {

  const table = document.getElementById("testTable");

  if (data.length === 0) {
    table.innerHTML = `
      <tr>
        <td colspan="6">No test cases found</td>
      </tr>
    `;
    return;
  }

  table.innerHTML = data.map(t => `
    <tr>
      <td>
        <input type="checkbox" class="chk" value="${t.file}">
      </td>
      <td>${t.id}</td>
      <td>${t.name}</td>
      <td>${t.project}</td>
      <td>
        <span class="status-badge ${
          t.status === "Passed" ? "badge-passed" :
          t.status === "Failed" ? "badge-failed" :
          "badge-notrun"
        }">
          ${t.status}
        </span>
      </td>
      <td>
        <button onclick="runSingle('${t.project}','${t.file}',false)">Run</button>
        <button class="live" onclick="runSingle('${t.project}','${t.file}',true)">Live</button>
        <button class="delete" onclick="deleteTest('${t.project}','${t.file}')">Delete</button>
        <button class="report" onclick="viewReport()">Report</button>
      </td>
    </tr>
  `).join("");
}

/* ================= FILTER ================= */

function applyFilter() {

  let filtered = allTests;

  const project = document.getElementById("projectFilter").value;
  const search = document.getElementById("searchInput").value.toLowerCase();

  if (project !== "All") {
    filtered = filtered.filter(t => t.project === project);
  }

  if (search) {
    filtered = filtered.filter(t =>
      t.id.toLowerCase().includes(search) ||
      t.name.toLowerCase().includes(search)
    );
  }

  renderTable(filtered);
  updateStats(filtered);
}

/* ================= RUN SINGLE ================= */

function runSingle(project, file, live) {

  fetch("/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project,
      files: [file],
      headed: live
    })
  })
    .then(res => res.text())
    .then(msg => {
      alert(msg);
      loadTests();
    });
}

/* ================= RUN SELECTED ================= */

function runSelected(live) {

  const selected = [...document.querySelectorAll(".chk:checked")]
    .map(cb => cb.value);

  if (selected.length === 0) {
    alert("Select at least one test case");
    return;
  }

  const project = allTests.find(t => t.file === selected[0]).project;

  fetch("/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project,
      files: selected,
      headed: live
    })
  })
    .then(res => res.text())
    .then(msg => {
      alert(msg);
      loadTests();
    });
}

/* ================= DELETE ================= */

function deleteTest(project, file) {

  if (!confirm("Are you sure?")) return;

  fetch("/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ project, file })
  })
    .then(res => res.text())
    .then(msg => {
      alert(msg);
      loadTests();
    });
}

/* ================= VIEW REPORT ================= */

function viewReport() {
  window.open("/report/index.html", "_blank");
}

/* ================= UPDATE STATS ================= */

function updateStats(data) {

  const total = data.length;
  const passed = data.filter(t => t.status === "Passed").length;
  const failed = data.filter(t => t.status === "Failed").length;

  document.getElementById("totalCount").innerText = total;
  document.getElementById("passedCount").innerText = passed;
  document.getElementById("failedCount").innerText = failed;
}

/* ================= INIT ================= */

loadTests();

// ===========================================
// SCHEDULE RUN FEATURE (NEW)
// ===========================================

document.getElementById("scheduleRunBtn").addEventListener("click", async () => {

  const selected = document.querySelectorAll("tbody input[type='checkbox']:checked");

  if (selected.length === 0) {
    alert("Select at least one test case");
    return;
  }

  const scheduleTime = document.getElementById("scheduleDateTime").value;
  if (!scheduleTime) {
    alert("Select date and time");
    return;
  }

  // Group files by project
  let grouped = {};

  selected.forEach(cb => {
    const row = cb.closest("tr");

    const id = row.children[1].innerText;
    const name = row.children[2].innerText;
    const project = row.children[3].innerText;

    const fileName = `${id}_${name}.spec.js`;

    if (!grouped[project]) grouped[project] = [];
    grouped[project].push(fileName);
  });

  const res = await fetch("/schedule-run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      groupedProjects: grouped,
      scheduleTime
    })
  });

  const result = await res.json();
  alert(result.message);
});
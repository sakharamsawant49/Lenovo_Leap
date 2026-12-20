
// ==========================================
// FOODSHARE PHASE 5 - IMPACT REPORT
// ==========================================

let impactData = null;


// ==========================================
// CHECK ADMIN ACCESS
// ==========================================

async function checkAdmin() {

    const response = await fetch("/api/admin/me", {
        credentials: "same-origin"
    });

    if (!response.ok) {

        window.location.href = "admin.html";

        throw new Error("Administrator login required.");

    }

}


// ==========================================
// LOAD IMPACT REPORT
// ==========================================

async function loadImpactReport() {

    try {

        await checkAdmin();

        const response = await fetch(
            "/api/admin/impact-report",
            {
                credentials: "same-origin"
            }
        );

        if (!response.ok) {
            throw new Error("Unable to load impact report.");
        }

        const data = await response.json();

        impactData = data.report;

        displayStatistics(impactData);

        displayQuantity(impactData.foodQuantity);

        displayMonthlyImpact(impactData.monthlyImpact);

    } catch (error) {

        console.error(error);

        document.getElementById("generatedAt").textContent =
            error.message;

    }

}


// ==========================================
// DISPLAY STATISTICS
// ==========================================

function displayStatistics(report) {

    document.getElementById("totalDonations").textContent =
        report.totalDonations;

    document.getElementById("completedDonations").textContent =
        report.completedDonations;

    document.getElementById("totalDonors").textContent =
        report.totalDonors;

    document.getElementById("totalReceivers").textContent =
        report.totalReceivers;

    document.getElementById("availableDonations").textContent =
        report.availableDonations;

    document.getElementById("totalRequests").textContent =
        report.totalRequests;

    document.getElementById("approvedRequests").textContent =
        report.approvedRequests;

    document.getElementById("reservedDonations").textContent =
        report.reservedDonations;

    document.getElementById("generatedAt").textContent =
        "Generated: " +
        new Date(report.generatedAt).toLocaleString();

}


// ==========================================
// DISPLAY FOOD QUANTITY
// ==========================================

function displayQuantity(items) {

    const table = document.getElementById("quantityTable");

    table.replaceChildren();

    if (!items.length) {

        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 2;

        cell.textContent = "No completed food quantities recorded.";

        row.append(cell);

        table.append(row);

        return;

    }

    items.forEach(item => {

        const row = document.createElement("tr");

        const unitCell = document.createElement("td");

        unitCell.textContent = item.unit || "Unspecified";

        const quantityCell = document.createElement("td");

        quantityCell.textContent =
            Number(item.total || 0).toLocaleString();

        row.append(unitCell, quantityCell);

        table.append(row);

    });

}


// ==========================================
// DISPLAY MONTHLY IMPACT
// ==========================================

function displayMonthlyImpact(items) {

    const container = document.getElementById("monthlyReport");

    container.replaceChildren();

    if (!items.length) {

        container.textContent =
            "No completed donation records are available.";

        return;

    }

    const maximum = Math.max(
        ...items.map(item => Number(item.total)),
        1
    );

    items.forEach(item => {

        const row = document.createElement("div");

        row.className = "month-row";

        const label = document.createElement("div");

        label.className = "month-label";

        const month = document.createElement("span");

        month.textContent = item.month;

        const count = document.createElement("strong");

        count.textContent = item.total + " donations";

        label.append(month, count);

        const bar = document.createElement("div");

        bar.className = "month-bar";

        const fill = document.createElement("div");

        fill.className = "month-fill";

        fill.style.width =
            (Number(item.total) / maximum * 100) + "%";

        bar.append(fill);

        row.append(label, bar);

        container.append(row);

    });

}


// ==========================================
// EXPORT CSV
// ==========================================

function downloadCSV() {

    if (!impactData) {

        alert("Impact report is not loaded yet.");

        return;

    }

    const rows = [

        ["FoodShare SDG Impact Report"],

        ["SDG", impactData.sdg],

        ["Generated At", impactData.generatedAt],

        [],

        ["Metric", "Value"],

        ["Total Donations", impactData.totalDonations],

        ["Completed Donations", impactData.completedDonations],

        ["Available Donations", impactData.availableDonations],

        ["Reserved Donations", impactData.reservedDonations],

        ["Total Donors", impactData.totalDonors],

        ["Total Receivers", impactData.totalReceivers],

        ["Total Requests", impactData.totalRequests],

        ["Approved Requests", impactData.approvedRequests],

        [],

        ["Food Unit", "Completed Quantity"],

        ...impactData.foodQuantity.map(item => [
            item.unit || "Unspecified",
            item.total
        ]),

        [],

        ["Month", "Completed Donations"],

        ...impactData.monthlyImpact.map(item => [
            item.month,
            item.total
        ])

    ];

    const csv = rows.map(row =>
        row.map(value =>
            '"' + String(value ?? "").replace(/"/g, '""') + '"'
        ).join(",")
    ).join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "FoodShare_SDG_Impact_Report.csv";

    link.click();

    URL.revokeObjectURL(url);

}


// ==========================================
// CSV BUTTON
// ==========================================

document.getElementById("csvButton")
    .addEventListener("click", downloadCSV);


// ==========================================
// START
// ==========================================

loadImpactReport();

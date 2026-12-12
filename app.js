const STORAGE_KEY = "collegecraft_state_v1";

let state = loadState();
let currentRole = "admin";
let currentView = "dashboard";

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn("Could not read localStorage, using default data.");
  }
  return getInitialData();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Could not save localStorage.");
  }
}

function resetDemoData() {
  state = getInitialData();
  saveState();
  renderAll();
  showToast("Demo campus data has been reset.");
}

// Initialization
document.addEventListener("DOMContentLoaded", () => {
  const today = getTodayISO();
  document.getElementById("qa-date").value = today;
  document.getElementById("schedule-date").value = today;
  document.getElementById("req-due").value = today;
  document.getElementById("bm-date").value = today;

  populateRoomSelect();
  renderAll();
});

function renderAll() {
  updateKPIs();
  renderDashboardLists();
  renderSchedule();
  renderInventory();
  renderCheckoutLog();
  populateAssetSelect();
}

// Navigation & Sidebar
function switchView(viewName) {
  currentView = viewName;
  document.querySelectorAll(".view").forEach((el) => el.classList.remove("active"));
  document.getElementById(`view-${viewName}`).classList.add("active");

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });

  const titles = {
    dashboard: ["Executive Dashboard", "Real-time campus space & equipment allotment overview"],
    schedule: ["Interactive Schedule & Room Allotment", "Hourly timeline with automated conflict detection & alternatives"],
    inventory: ["Equipment & Asset Inventory", "Searchable campus assets with automatic lab bundling"],
    checkout: ["Check-Out & Return Log", "Request workflow, lab admin approvals, and return tracking"]
  };

  document.getElementById("page-title").textContent = titles[viewName][0];
  document.getElementById("page-subtitle").textContent = titles[viewName][1];

  toggleSidebar(false);
}

function toggleSidebar(open) {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebar-overlay");
  sidebar.classList.toggle("open", open);
  overlay.classList.toggle("open", open);
}

function changeRole(role) {
  currentRole = role;
  renderDashboardLists();
  renderCheckoutLog();
  renderInventory();
  showToast(`Switched active role to ${role === "admin" ? "Lab Admin / Coordinator" : "Faculty / Student"}`);
}

// Toast helper
function showToast(message) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

// Status Badge Helper
function getStatusBadge(status) {
  if (status === "Available") {
    return `<span class="badge badge-available">● Available</span>`;
  }
  if (status === "Pending" || status === "Reserved") {
    return `<span class="badge badge-pending">● ${status}</span>`;
  }
  if (status === "In Use" || status === "Checked Out") {
    return `<span class="badge badge-reserved">● ${status}</span>`;
  }
  if (status === "Returned") {
    return `<span class="badge badge-available">● Returned</span>`;
  }
  return `<span class="badge badge-occupied">● ${status}</span>`;
}

// KPIs
function updateKPIs() {
  const today = getTodayISO();
  const activeBookings = state.bookings.length;

  // Rooms that do not have a booking in the current/next active slot or have open slots today
  const busyRoomIdsToday = new Set(
    state.bookings.filter((b) => b.date === today && b.slot === "10:00-11:00").map((b) => b.roomId)
  );
  const availableRoomsCount = state.rooms.length - busyRoomIdsToday.size;

  const checkedOutCount = state.equipment.filter((e) => e.status === "In Use").length;
  const pendingCount = state.checkoutLogs.filter((l) => l.status === "Pending").length;

  document.getElementById("kpi-active-bookings").textContent = activeBookings;
  document.getElementById("kpi-available-rooms").textContent = availableRoomsCount;
  document.getElementById("kpi-total-rooms-meta").textContent = `Out of ${state.rooms.length} campus spaces`;
  document.getElementById("kpi-checked-out").textContent = checkedOutCount;
  document.getElementById("kpi-pending-requests").textContent = pendingCount;
  document.getElementById("nav-pending-badge").textContent = pendingCount;
}

// Conflict Detection & Bundled Asset Linking
function findBookingConflict(roomId, date, slot) {
  return state.bookings.find((b) => b.roomId === roomId && b.date === date && b.slot === slot);
}

function getAlternatives(roomId, date, slot) {
  const targetRoom = state.rooms.find((r) => r.id === roomId);
  if (!targetRoom) return { rooms: [], slots: [] };

  const openRooms = state.rooms.filter(
    (r) =>
      r.id !== roomId &&
      r.capacity >= targetRoom.capacity * 0.7 &&
      !findBookingConflict(r.id, date, slot)
  );

  const openSlots = TIME_SLOTS.filter((s) => s !== slot && !findBookingConflict(roomId, date, s));
  return { rooms: openRooms.slice(0, 2), slots: openSlots.slice(0, 3) };
}

function createBooking(roomId, date, slot, requester) {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return null;

  const newBooking = {
    id: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
    roomId,
    date,
    slot,
    requester,
    bundledAssets: [...room.bundledAssets]
  };

  state.bookings.push(newBooking);

  // Automatically link bundled assets (e.g., CS Lab 101 desktops & projector)
  room.bundledAssets.forEach((assetId) => {
    const asset = state.equipment.find((e) => e.id === assetId);
    if (asset && asset.status === "Available") {
      asset.status = "In Use";
      asset.assignedTo = `${room.name} (${requester})`;
    }
  });

  saveState();
  renderAll();
  return { booking: newBooking, room };
}

function releaseBooking(bookingId) {
  const idx = state.bookings.findIndex((b) => b.id === bookingId);
  if (idx === -1) return;
  const [removed] = state.bookings.splice(idx, 1);

  // Release bundled assets if no other booking holds that room
  const stillBooked = state.bookings.some((b) => b.roomId === removed.roomId);
  if (!stillBooked) {
    removed.bundledAssets.forEach((assetId) => {
      const asset = state.equipment.find((e) => e.id === assetId);
      if (asset && asset.status === "In Use") {
        asset.status = "Available";
        asset.assignedTo = null;
      }
    });
  }

  saveState();
  renderAll();
  closeDetailModal();
  showToast(`Booking ${bookingId} released and bundled assets updated.`);
}

// Quick Allocate Engine
function handleQuickAllocate(e) {
  e.preventDefault();
  const type = document.getElementById("qa-type").value;
  const date = document.getElementById("qa-date").value;
  const slot = document.getElementById("qa-slot").value;
  const capacity = parseInt(document.getElementById("qa-capacity").value, 10) || 1;
  const requester = document.getElementById("qa-requester").value.trim();
  const resultBox = document.getElementById("qa-result");

  if (type === "Equipment") {
    const availAssets = state.equipment.filter((eq) => eq.status === "Available");
    if (availAssets.length === 0) {
      resultBox.className = "qa-result conflict";
      resultBox.innerHTML = `<span><strong>No equipment available</strong> right now. Check the Inventory tab for maintenance or return times.</span>`;
      resultBox.classList.remove("hidden");
      return;
    }
    const chosen = availAssets[0];
    const req = {
      id: `REQ-${Math.floor(500 + Math.random() * 499)}`,
      assetId: chosen.id,
      assetName: chosen.name,
      requester,
      department: `Quick Allocate (${slot})`,
      dueDate: date,
      status: "Pending"
    };
    state.checkoutLogs.unshift(req);
    saveState();
    renderAll();

    resultBox.className = "qa-result success";
    resultBox.innerHTML = `
      <span><strong>Matched Equipment:</strong> ${chosen.name} (${chosen.id}) queued for approval under <em>${requester}</em>.</span>
      <button class="btn btn-sm btn-outline" onclick="switchView('checkout')">View in Check-Out Log</button>
    `;
    resultBox.classList.remove("hidden");
    showToast(`Auto-matched ${chosen.id} for ${requester}`);
    return;
  }

  // Room Best-Match: filter by type & capacity, sort smallest sufficient capacity first
  const candidates = state.rooms
    .filter((r) => r.type === type && r.capacity >= capacity)
    .sort((a, b) => a.capacity - b.capacity);

  const bestMatch = candidates.find((r) => !findBookingConflict(r.id, date, slot));

  if (bestMatch) {
    const created = createBooking(bestMatch.id, date, slot, requester);
    const bundleText =
      bestMatch.bundledAssets.length > 0
        ? ` • Bundled assets linked: ${bestMatch.bundledAssets.join(", ")}`
        : "";
    resultBox.className = "qa-result success";
    resultBox.innerHTML = `
      <span><strong>Allocated ${bestMatch.name}</strong> (Cap: ${bestMatch.capacity}) on ${date} (${slot})${bundleText}</span>
      <button class="btn btn-sm btn-outline" onclick="switchView('schedule')">View on Timeline</button>
    `;
    resultBox.classList.remove("hidden");
    showToast(`Assigned ${bestMatch.name} (${created.booking.id})`);
  } else {
    // Suggest an alternative slot or any open room
    const anyOpenRoom = state.rooms
      .filter((r) => r.capacity >= capacity && !findBookingConflict(r.id, date, slot))
      .sort((a, b) => a.capacity - b.capacity)[0];

    const altSlot = candidates.length
      ? TIME_SLOTS.find((s) => !findBookingConflict(candidates[0].id, date, s))
      : null;

    let suggestionHtml = `<span><strong>Conflict:</strong> No ${type} with capacity ≥ ${capacity} is free at ${slot} on ${date}.</span>`;
    if (anyOpenRoom) {
      suggestionHtml += `<button class="btn btn-sm btn-primary" onclick="quickBookAlternative('${anyOpenRoom.id}', '${date}', '${slot}', '${escapeHtml(requester)}')">Assign ${anyOpenRoom.name} (${anyOpenRoom.type})</button>`;
    } else if (altSlot && candidates[0]) {
      suggestionHtml += `<button class="btn btn-sm btn-primary" onclick="quickBookAlternative('${candidates[0].id}', '${date}', '${altSlot}', '${escapeHtml(requester)}')">Book ${candidates[0].name} at ${altSlot}</button>`;
    }

    resultBox.className = "qa-result conflict";
    resultBox.innerHTML = suggestionHtml;
    resultBox.classList.remove("hidden");
  }
}

function quickBookAlternative(roomId, date, slot, requester) {
  const res = createBooking(roomId, date, slot, requester);
  if (res) {
    const resultBox = document.getElementById("qa-result");
    resultBox.className = "qa-result success";
    resultBox.innerHTML = `<span><strong>Alternative Confirmed:</strong> ${res.room.name} booked for ${date} (${slot}).</span>`;
    showToast(`Booked alternative ${res.room.name}`);
  }
}

// Dashboard Lists
function renderDashboardLists() {
  const bookingsContainer = document.getElementById("dashboard-bookings-list");
  const todayBookings = state.bookings.slice(0, 5);

  if (todayBookings.length === 0) {
    bookingsContainer.innerHTML = `<div class="list-item"><div class="list-item-meta">No active room bookings yet.</div></div>`;
  } else {
    bookingsContainer.innerHTML = todayBookings
      .map((b) => {
        const room = state.rooms.find((r) => r.id === b.roomId);
        const bundleNote =
          b.bundledAssets.length > 0 ? ` • Linked: ${b.bundledAssets.join(", ")}` : "";
        return `
          <div class="list-item">
            <div>
              <div class="list-item-title">${room ? room.name : b.roomId} — ${b.slot}</div>
              <div class="list-item-meta">${b.requester}${bundleNote}</div>
            </div>
            <span class="badge badge-occupied">Occupied</span>
          </div>
        `;
      })
      .join("");
  }

  const pendingContainer = document.getElementById("dashboard-pending-list");
  const pendingLogs = state.checkoutLogs.filter((l) => l.status === "Pending");

  if (pendingLogs.length === 0) {
    pendingContainer.innerHTML = `<div class="list-item"><div class="list-item-meta">All equipment requests have been processed.</div></div>`;
  } else {
    pendingContainer.innerHTML = pendingLogs
      .map(
        (l) => `
        <div class="list-item">
          <div>
            <div class="list-item-title">${l.assetName} <span class="asset-id">${l.assetId}</span></div>
            <div class="list-item-meta">${l.requester} • ${l.department}</div>
          </div>
          ${
            currentRole === "admin"
              ? `<button class="btn btn-sm btn-success" onclick="approveCheckout('${l.id}')">Approve</button>`
              : getStatusBadge("Pending")
          }
        </div>
      `
      )
      .join("");
  }
}

// Schedule Timeline View
function renderSchedule() {
  const date = document.getElementById("schedule-date").value || getTodayISO();
  const typeFilter = document.getElementById("schedule-filter-type").value;
  const table = document.getElementById("schedule-grid");

  const filteredRooms = state.rooms.filter(
    (r) => typeFilter === "All" || r.type === typeFilter
  );

  let html = `<thead><tr><th class="timeline-room-cell">Campus Space</th>`;
  TIME_SLOTS.forEach((slot) => {
    html += `<th>${slot}</th>`;
  });
  html += `</tr></thead><tbody>`;

  filteredRooms.forEach((room) => {
    html += `<tr>
      <td class="timeline-room-cell">
        <div class="room-name">${room.name}</div>
        <div class="room-meta">${room.type} • Cap ${room.capacity}${room.bundledAssets.length ? ` • ${room.bundledAssets.length} Bundled` : ""}</div>
      </td>`;

    TIME_SLOTS.forEach((slot) => {
      const booking = findBookingConflict(room.id, date, slot);
      if (booking) {
        html += `
          <td class="slot-cell slot-booked" onclick="openDetailModal('${booking.id}')">
            <span class="slot-booked-title">Occupied</span>
            <span class="slot-booked-sub">${truncate(booking.requester, 18)}</span>
          </td>`;
      } else {
        html += `
          <td class="slot-cell slot-open" onclick="openBookingModal('${room.id}', '${date}', '${slot}')">
            <span>+ Available</span>
          </td>`;
      }
    });

    html += `</tr>`;
  });

  html += `</tbody>`;
  table.innerHTML = html;
}

function simulateConflictDemo() {
  const date = document.getElementById("schedule-date").value || getTodayISO();
  const existing = state.bookings.find((b) => b.date === date) || state.bookings[0];
  if (!existing) {
    showToast("Create a booking first to test conflict detection.");
    return;
  }
  const room = state.rooms.find((r) => r.id === existing.roomId);
  const alts = getAlternatives(existing.roomId, existing.date, existing.slot);
  const banner = document.getElementById("schedule-conflict-banner");

  let altButtons = alts.rooms
    .map(
      (r) =>
        `<button class="btn btn-sm btn-outline" onclick="quickBookAlternative('${r.id}', '${existing.date}', '${existing.slot}', 'Conflict-Resolved Session'); document.getElementById('schedule-conflict-banner').classList.add('hidden');">Use ${r.name} (${existing.slot})</button>`
    )
    .join("");

  altButtons += alts.slots
    .slice(0, 2)
    .map(
      (s) =>
        `<button class="btn btn-sm btn-outline" onclick="quickBookAlternative('${existing.roomId}', '${existing.date}', '${s}', 'Conflict-Resolved Session'); document.getElementById('schedule-conflict-banner').classList.add('hidden');">Use ${room.name} at ${s}</button>`
    )
    .join("");

  banner.innerHTML = `
    <div><strong>Scheduling Conflict Detected:</strong> ${room.name} is already occupied on ${existing.date} (${existing.slot}) by <em>${existing.requester}</em>.</div>
    <div class="conflict-suggestions">${altButtons}</div>
  `;
  banner.classList.remove("hidden");
}

// Inventory View
function renderInventory() {
  const search = document.getElementById("inv-search").value.toLowerCase();
  const category = document.getElementById("inv-category").value;
  const status = document.getElementById("inv-status").value;
  const tbody = document.getElementById("inventory-tbody");

  const filtered = state.equipment.filter((item) => {
    const matchesSearch =
      item.id.toLowerCase().includes(search) ||
      item.name.toLowerCase().includes(search) ||
      item.location.toLowerCase().includes(search);
    const matchesCat = category === "All" || item.category === category;
    const matchesStatus = status === "All" || item.status === status;
    return matchesSearch && matchesCat && matchesStatus;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:24px;">No matching equipment assets found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((item) => {
      const bundleTag = item.bundledRoomId
        ? `<div class="room-meta">Bundled with ${item.location}</div>`
        : "";
      const actionBtn =
        item.status === "Available"
          ? `<button class="btn btn-sm btn-primary" onclick="prefillCheckoutRequest('${item.id}')">Request</button>`
          : currentRole === "admin"
          ? `<button class="btn btn-sm btn-outline" onclick="toggleMaintenance('${item.id}')">${
              item.status === "Under Maintenance" ? "Mark Available" : "Maintenance"
            }</button>`
          : `<span class="room-meta">—</span>`;

      return `
        <tr>
          <td><span class="asset-id">${item.id}</span></td>
          <td><strong>${item.name}</strong></td>
          <td>${item.category}</td>
          <td>${item.location}${bundleTag}</td>
          <td>${getStatusBadge(item.status)}</td>
          <td>${item.assignedTo || `<span class="room-meta">Unassigned</span>`}</td>
          <td>${actionBtn}</td>
        </tr>
      `;
    })
    .join("");
}

function toggleMaintenance(assetId) {
  const asset = state.equipment.find((e) => e.id === assetId);
  if (!asset) return;
  if (asset.status === "Under Maintenance") {
    asset.status = "Available";
    asset.assignedTo = null;
  } else {
    asset.status = "Under Maintenance";
    asset.assignedTo = "Lab Maintenance";
  }
  saveState();
  renderAll();
  showToast(`Updated ${asset.id} status to ${asset.status}.`);
}

function prefillCheckoutRequest(assetId) {
  switchView("checkout");
  document.getElementById("req-asset").value = assetId;
  document.getElementById("req-user").focus();
}

// Check-Out & Return Log
function populateAssetSelect() {
  const select = document.getElementById("req-asset");
  const available = state.equipment.filter((e) => e.status === "Available");
  if (available.length === 0) {
    select.innerHTML = `<option value="">No available assets right now</option>`;
    return;
  }
  select.innerHTML = available
    .map((e) => `<option value="${e.id}">${e.id} — ${e.name}</option>`)
    .join("");
}

function handleEquipmentRequest(e) {
  e.preventDefault();
  const assetId = document.getElementById("req-asset").value;
  const requester = document.getElementById("req-user").value.trim();
  const department = document.getElementById("req-department").value.trim();
  const dueDate = document.getElementById("req-due").value;

  const asset = state.equipment.find((a) => a.id === assetId);
  if (!asset) {
    showToast("Please select an available asset.");
    return;
  }

  state.checkoutLogs.unshift({
    id: `REQ-${Math.floor(500 + Math.random() * 499)}`,
    assetId: asset.id,
    assetName: asset.name,
    requester,
    department,
    dueDate,
    status: "Pending"
  });

  saveState();
  renderAll();
  e.target.reset();
  document.getElementById("req-due").value = getTodayISO();
  showToast(`Check-out request submitted for ${asset.id}.`);
}

function renderCheckoutLog() {
  const filter = document.getElementById("log-filter-status").value;
  const tbody = document.getElementById("checkout-tbody");

  const filtered = state.checkoutLogs.filter(
    (l) => filter === "All" || l.status === filter
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">No requests match this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((l) => {
      let actions = `<span class="room-meta">Completed</span>`;
      if (currentRole === "admin") {
        if (l.status === "Pending") {
          actions = `<button class="btn btn-sm btn-success" onclick="approveCheckout('${l.id}')">Approve &amp; Issue</button>`;
        } else if (l.status === "Checked Out") {
          actions = `<button class="btn btn-sm btn-primary" onclick="markReturned('${l.id}')">Mark Returned</button>`;
        }
      } else if (l.status !== "Returned") {
        actions = `<span class="room-meta">Admin action</span>`;
      }

      return `
        <tr>
          <td><span class="asset-id">${l.id}</span></td>
          <td><strong>${l.assetName}</strong><div class="room-meta">${l.assetId}</div></td>
          <td>${l.requester}<div class="room-meta">${l.department}</div></td>
          <td>${l.dueDate}</td>
          <td>${getStatusBadge(l.status)}</td>
          <td>${actions}</td>
        </tr>
      `;
    })
    .join("");
}

function approveCheckout(reqId) {
  const req = state.checkoutLogs.find((r) => r.id === reqId);
  if (!req) return;
  const asset = state.equipment.find((e) => e.id === req.assetId);

  if (asset && asset.status !== "Available") {
    showToast(`Conflict: ${asset.id} is currently ${asset.status}.`);
    return;
  }

  req.status = "Checked Out";
  if (asset) {
    asset.status = "In Use";
    asset.assignedTo = req.requester;
  }

  saveState();
  renderAll();
  showToast(`Approved ${req.id} — ${req.assetId} checked out to ${req.requester}.`);
}

function markReturned(reqId) {
  const req = state.checkoutLogs.find((r) => r.id === reqId);
  if (!req) return;
  req.status = "Returned";

  const asset = state.equipment.find((e) => e.id === req.assetId);
  if (asset) {
    asset.status = "Available";
    asset.assignedTo = null;
  }

  saveState();
  renderAll();
  showToast(`${req.assetId} marked returned and is now Available.`);
}

// Modals
function populateRoomSelect() {
  const select = document.getElementById("bm-room");
  select.innerHTML = state.rooms
    .map((r) => `<option value="${r.id}">${r.name} (${r.type}, Cap ${r.capacity})</option>`)
    .join("");
}

function openBookingModal(roomId, date, slot) {
  populateRoomSelect();
  if (roomId) document.getElementById("bm-room").value = roomId;
  document.getElementById("bm-date").value = date || getTodayISO();
  if (slot) document.getElementById("bm-slot").value = slot;
  document.getElementById("bm-requester").value = "";
  checkModalConflictPreview();
  document.getElementById("booking-modal").classList.remove("hidden");
}

function closeBookingModal() {
  document.getElementById("booking-modal").classList.add("hidden");
}

function checkModalConflictPreview() {
  const roomId = document.getElementById("bm-room").value;
  const date = document.getElementById("bm-date").value;
  const slot = document.getElementById("bm-slot").value;
  const room = state.rooms.find((r) => r.id === roomId);

  const bundleBox = document.getElementById("bm-bundle-info");
  if (room && room.bundledAssets.length > 0) {
    bundleBox.innerHTML = `<strong>Auto-Bundled Equipment:</strong> Booking <em>${room.name}</em> automatically links: <strong>${room.bundledAssets.join(", ")}</strong>.`;
    bundleBox.classList.remove("hidden");
  } else {
    bundleBox.classList.add("hidden");
  }

  const conflict = findBookingConflict(roomId, date, slot);
  const alertBox = document.getElementById("bm-conflict-alert");
  const submitBtn = document.getElementById("bm-submit-btn");

  if (conflict) {
    const alts = getAlternatives(roomId, date, slot);
    const roomBtns = alts.rooms
      .map(
        (r) =>
          `<button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('bm-room').value='${r.id}';checkModalConflictPreview();">Switch to ${r.name}</button>`
      )
      .join("");
    const slotBtns = alts.slots
      .slice(0, 2)
      .map(
        (s) =>
          `<button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('bm-slot').value='${s}';checkModalConflictPreview();">Try ${s}</button>`
      )
      .join("");

    alertBox.innerHTML = `
      <div><strong>Conflict Detected:</strong> Already booked by <em>${conflict.requester}</em>.</div>
      <div class="conflict-suggestions">${roomBtns}${slotBtns}</div>
    `;
    alertBox.classList.remove("hidden");
    submitBtn.disabled = true;
    submitBtn.style.opacity = "0.5";
  } else {
    alertBox.classList.add("hidden");
    submitBtn.disabled = false;
    submitBtn.style.opacity = "1";
  }
}

function handleModalBookingSubmit(e) {
  e.preventDefault();
  const roomId = document.getElementById("bm-room").value;
  const date = document.getElementById("bm-date").value;
  const slot = document.getElementById("bm-slot").value;
  const requester = document.getElementById("bm-requester").value.trim();

  if (findBookingConflict(roomId, date, slot)) {
    checkModalConflictPreview();
    return;
  }

  const res = createBooking(roomId, date, slot, requester);
  closeBookingModal();
  showToast(`Allotted ${res.room.name} for ${slot}`);
}

function openDetailModal(bookingId) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return;
  const room = state.rooms.find((r) => r.id === booking.roomId);

  const bundleHtml =
    booking.bundledAssets.length > 0
      ? `<div class="bundle-info"><strong>Linked Bundled Assets:</strong> ${booking.bundledAssets.join(", ")}</div>`
      : `<div class="room-meta">No bundled equipment linked to this space.</div>`;

  document.getElementById("detail-modal-body").innerHTML = `
    <div><strong>Booking ID:</strong> <span class="asset-id">${booking.id}</span></div>
    <div><strong>Space:</strong> ${room ? room.name : booking.roomId} (${room ? room.building : ""})</div>
    <div><strong>Date &amp; Slot:</strong> ${booking.date} • ${booking.slot}</div>
    <div><strong>Allocated To:</strong> ${booking.requester}</div>
    ${bundleHtml}
  `;

  document.getElementById("detail-cancel-btn").onclick = () => releaseBooking(booking.id);
  document.getElementById("detail-modal").classList.remove("hidden");
}

function closeDetailModal() {
  document.getElementById("detail-modal").classList.add("hidden");
}

// Helpers
function truncate(str, max) {
  return str.length > max ? str.slice(0, max - 1) + "…" : str;
}

function escapeHtml(str) {
  return str.replace(/'/g, "\\'").replace(/"/g, "&quot;");
}

// Realistic sample campus data for CollegeCraft

const TIME_SLOTS = [
  "09:00-10:00",
  "10:00-11:00",
  "11:00-12:00",
  "12:00-13:00",
  "14:00-15:00",
  "15:00-16:00",
  "16:00-17:00"
];

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getInitialData() {
  const today = getTodayISO();

  return {
    rooms: [
      {
        id: "RM-101",
        name: "CS Lab 101",
        type: "Lab",
        capacity: 40,
        building: "Academic Block A",
        bundledAssets: ["#PC-101-A", "#PC-101-B", "#PRJ-01"]
      },
      {
        id: "RM-204",
        name: "ECE Electronics Lab 204",
        type: "Lab",
        capacity: 30,
        building: "Engineering Wing",
        bundledAssets: ["#OSC-04", "#OSC-05"]
      },
      {
        id: "RM-302",
        name: "AI & Robotics Lab 302",
        type: "Lab",
        capacity: 25,
        building: "Innovation Center",
        bundledAssets: ["#KIT-01"]
      },
      {
        id: "RM-201",
        name: "Room 201",
        type: "Classroom",
        capacity: 60,
        building: "Academic Block A",
        bundledAssets: []
      },
      {
        id: "RM-205",
        name: "Room 205",
        type: "Classroom",
        capacity: 45,
        building: "Academic Block B",
        bundledAssets: []
      },
      {
        id: "RM-SHB",
        name: "Seminar Hall B",
        type: "Seminar Hall",
        capacity: 120,
        building: "Admin & Conference Block",
        bundledAssets: ["#PRJ-02"]
      },
      {
        id: "RM-AUD",
        name: "Main Auditorium",
        type: "Seminar Hall",
        capacity: 350,
        building: "Central Campus",
        bundledAssets: ["#PRJ-03"]
      }
    ],

    equipment: [
      {
        id: "#OSC-04",
        name: "Digital Oscilloscope (100MHz)",
        category: "Lab Instrument",
        location: "ECE Electronics Lab 204",
        bundledRoomId: "RM-204",
        status: "Available",
        assignedTo: null
      },
      {
        id: "#OSC-05",
        name: "Digital Oscilloscope (100MHz)",
        category: "Lab Instrument",
        location: "ECE Electronics Lab 204",
        bundledRoomId: "RM-204",
        status: "In Use",
        assignedTo: "Prof. R. Verma (ECE-204)"
      },
      {
        id: "#PC-101-A",
        name: "Dell OptiPlex Workstations (Batch A - 20x)",
        category: "Desktop System",
        location: "CS Lab 101",
        bundledRoomId: "RM-101",
        status: "In Use",
        assignedTo: "CS Lab 101 (CS-301)"
      },
      {
        id: "#PC-101-B",
        name: "Dell OptiPlex Workstations (Batch B - 20x)",
        category: "Desktop System",
        location: "CS Lab 101",
        bundledRoomId: "RM-101",
        status: "In Use",
        assignedTo: "CS Lab 101 (CS-301)"
      },
      {
        id: "#PRJ-01",
        name: "BenQ Smart Classroom Projector",
        category: "Projector",
        location: "CS Lab 101",
        bundledRoomId: "RM-101",
        status: "In Use",
        assignedTo: "CS Lab 101 (CS-301)"
      },
      {
        id: "#PRJ-02",
        name: "Epson 4K Laser Projector",
        category: "Projector",
        location: "Seminar Hall B",
        bundledRoomId: "RM-SHB",
        status: "Available",
        assignedTo: null
      },
      {
        id: "#PRJ-03",
        name: "Christie Auditorium Dual Projector",
        category: "Projector",
        location: "Main Auditorium",
        bundledRoomId: "RM-AUD",
        status: "Available",
        assignedTo: null
      },
      {
        id: "#LAP-12",
        name: "MacBook Pro M3 Loaner #12",
        category: "Laptop",
        location: "Central IT Desk",
        bundledRoomId: null,
        status: "In Use",
        assignedTo: "Aarav Patel (#22CS018)"
      },
      {
        id: "#LAP-15",
        name: "ThinkPad X1 Carbon Loaner #15",
        category: "Laptop",
        location: "Central IT Desk",
        bundledRoomId: null,
        status: "Available",
        assignedTo: null
      },
      {
        id: "#KIT-01",
        name: "Arduino & Sensor IoT Lab Kit",
        category: "Lab Kit",
        location: "AI & Robotics Lab 302",
        bundledRoomId: "RM-302",
        status: "Available",
        assignedTo: null
      },
      {
        id: "#KIT-08",
        name: "Xilinx Spartan-7 FPGA Kit",
        category: "Lab Kit",
        location: "ECE Electronics Lab 204",
        bundledRoomId: "RM-204",
        status: "Under Maintenance",
        assignedTo: "Lab Maintenance"
      }
    ],

    bookings: [
      {
        id: "BK-1001",
        roomId: "RM-101",
        date: today,
        slot: "09:00-10:00",
        requester: "CS-301 Operating Systems (Dr. Mehta)",
        bundledAssets: ["#PC-101-A", "#PC-101-B", "#PRJ-01"]
      },
      {
        id: "BK-1002",
        roomId: "RM-204",
        date: today,
        slot: "10:00-11:00",
        requester: "ECE-204 Analog Circuits (Prof. Verma)",
        bundledAssets: ["#OSC-04", "#OSC-05"]
      },
      {
        id: "BK-1003",
        roomId: "RM-201",
        date: today,
        slot: "11:00-12:00",
        requester: "MA-102 Linear Algebra (Dr. Rao)",
        bundledAssets: []
      },
      {
        id: "BK-1004",
        roomId: "RM-AUD",
        date: today,
        slot: "14:00-15:00",
        requester: "Annual Tech Symposium Keynote",
        bundledAssets: ["#PRJ-03"]
      }
    ],

    checkoutLogs: [
      {
        id: "REQ-401",
        assetId: "#LAP-12",
        assetName: "MacBook Pro M3 Loaner #12",
        requester: "Aarav Patel (#22CS018)",
        department: "CS-401 Capstone",
        dueDate: today,
        status: "Checked Out"
      },
      {
        id: "REQ-402",
        assetId: "#OSC-05",
        assetName: "Digital Oscilloscope (100MHz)",
        requester: "Prof. R. Verma",
        department: "ECE-204",
        dueDate: today,
        status: "Checked Out"
      },
      {
        id: "REQ-403",
        assetId: "#OSC-04",
        assetName: "Digital Oscilloscope (100MHz)",
        requester: "Neha Singh (#23EC041)",
        department: "ECE-204 Signal Lab",
        dueDate: today,
        status: "Pending"
      },
      {
        id: "REQ-404",
        assetId: "#LAP-15",
        assetName: "ThinkPad X1 Carbon Loaner #15",
        requester: "Dr. K. Iyer",
        department: "AI-305 Workshop",
        dueDate: today,
        status: "Pending"
      }
    ]
  };
}

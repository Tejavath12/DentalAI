
import { useState, useEffect } from "react";
import "./App.css";

const teeth = [
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38
];

const navItems = [
  { name: "Dashboard", icon: "⌂" },
  { name: "Diagnostics AI", icon: "◈" },
  { name: "New Analysis", icon: "+" },
  { name: "Patients", icon: "♙" },
  { name: "Dataset Management", icon: "▦" },
  { name: "History", icon: "◷" },
  { name: "Reports", icon: "▤" },
  { name: "Adaptive Fusion", icon: "◉" },
  { name: "Explainable AI", icon: "✧" }
];

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [selectedTooth, setSelectedTooth] = useState("26");
  const [xrayFile, setXrayFile] = useState(null);
  const [hsiFile, setHsiFile] = useState(null);
  const [xrayPreview, setXrayPreview] = useState("");
  const [hsiPreview, setHsiPreview] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState({ xray: 1, hsi: 1, image:1 });
  const [viewer, setViewer] = useState("");
  const [datasetImages, setDatasetImages] = useState([]);
  const [datasetCategory, setDatasetCategory] = useState("xray");
  const [datasetLoading, setDatasetLoading] = useState(false);
  const [datasetError, setDatasetError] = useState("");
  const [datasetTotal, setDatasetTotal] = useState(0);
  

  const [patients, setPatients] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("dentalai_patients")) || [];
    } catch {
      return[];
    }
  });

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("dentalai_history")) || [];
    } catch {
      return [];
    }
  });

  const [showPatientForm, setShowPatientForm] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState(null);
  const [searchPatient, setSearchPatient] = useState("");

  const [patientForm, setPatientForm] = useState({
    id: "",
    name: "",
    age: "",
    gender: "",
    phone: "",
    email: "",
    complaint: "",
    medicalHistory: "",
    dentalHistory: "",
    allergies: "",
    notes: ""
  });

  useEffect(() => {
    localStorage.setItem("dentalai_patients", JSON.stringify(patients));
  }, [patients]);

  useEffect(() => {
    localStorage.setItem("dentalai_history", JSON.stringify(history));
  }, [history]);

  const handlePatientFormChange = (e) => {
    const { name, value } = e.target;

    setPatientForm(prev => ({
      ...prev,
      [name]: value
    }));
  };
  useEffect(() => {
  if (activePage !== "Dataset Management") return;

  const fetchDatasetImages = async () => {
    setDatasetLoading(true);
    setDatasetError("");

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/dataset/images?category=${datasetCategory}&limit=50`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load dataset images");
      }

      setDatasetImages(data.images || []);
      setDatasetTotal(data.total || 0);
    } catch (err) {
      setDatasetError(err.message);
    } finally {
      setDatasetLoading(false);
    }
  };

  fetchDatasetImages();
}, [activePage, datasetCategory]);


  const handleSavePatient = (e) => {
    e.preventDefault();

    if (
      !patientForm.id.trim() ||
      !patientForm.name.trim() ||
      !patientForm.age ||
      !patientForm.gender ||
      !patientForm.phone.trim()
    ) {
      alert("Please fill all required patient details.");
      return;
    }

    const patientData = {
      ...patientForm,
      id: patientForm.id.trim(),
      name: patientForm.name.trim(),
      age: Number(patientForm.age),
      phone: patientForm.phone.trim()
    };

    if (editingPatientId) {
      setPatients(prev =>
        prev.map(patient =>
          patient.id === editingPatientId
            ? patientData
            : patient
        )
      );
      alert("Patient details updated successfully.");
    } else {
      const alreadyExists = patients.some(
        patient =>
          patient.id.toLowerCase() === patientData.id.toLowerCase()
      );

      if (alreadyExists) {
        alert("This Patient ID already exists.");
        return;
      }

      setPatients(prev => [...prev, patientData]);
      alert("Patient added successfully.");
    }

    setPatientForm({
      id: "",
      name: "",
      age: "",
      gender: "",
      phone: "",
      email: "",
      complaint: "",
      medicalHistory: "",
      dentalHistory: "",
      allergies: "",
      notes: ""
    });

    setEditingPatientId(null);
    setShowPatientForm(false);
  };

  const handleEditPatient = (patient) => {
    setPatientForm({ ...patient });
    setEditingPatientId(patient.id);
    setShowPatientForm(true);
  };

  const handleDeletePatient = (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this patient?"
    );

    if (!confirmed) return;

    setPatients(prev => prev.filter(patient => patient.id !== id));
    alert("Patient deleted successfully.");
  };

  const handleAddPatient = () => {
    setPatientForm({
      id: "",
      name: "",
      age: "",
      gender: "",
      phone: "",
      email: "",
      complaint: "",
      medicalHistory: "",
      dentalHistory: "",
      allergies: "",
      notes: ""
    });

    setEditingPatientId(null);
    setShowPatientForm(true);
  };

  const filteredPatients = patients.filter(patient =>
    patient.name.toLowerCase().includes(searchPatient.toLowerCase()) ||
    patient.id.toLowerCase().includes(searchPatient.toLowerCase()) ||
    patient.phone.includes(searchPatient)
  );

  const handleFileChange = (file, type) => {
  if (!file) return;
const allowedTypes = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/tiff"
];

if (
  !allowedTypes.includes(file.type.toLowerCase()) &&
  !/\.(jpg|jpeg|png|webp|tif|tiff)$/i.test(file.name)
) {
  setError("Please upload JPG, PNG, WEBP or TIFF images only.");
  return;
}

  setError("");

  const preview = URL.createObjectURL(file);

  if (type === "xray") {
    setXrayFile(file);
    setXrayPreview(preview);
  } else if (type === "hsi") {
    setHsiFile(file);
    setHsiPreview(preview);
  }
};

  const handleAnalysis = async () => {
    if (!patientId.trim()) {
      setError("Please enter a Patient ID.");
      return;
    }

    if (!xrayFile || !hsiFile) {
      setError("Please upload both X-ray and HSI images.");
      return;
    }

    setError("");
    setLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append("patient_id", patientId);
    formData.append("tooth_number", selectedTooth);
    formData.append("xray", xrayFile);
    formData.append("hsi", hsiFile);

    try {
      const response = await fetch("http://127.0.0.1:8000/analyze", {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed.");
      }

      setResult(data);

      const matchedPatient = patients.find(
        patient =>
          patient.id.toLowerCase() === patientId.trim().toLowerCase()
      );

      const historyEntry = {
        id: Date.now().toString(),
        patientId: patientId.trim(),
        patientName: matchedPatient?.name || "Patient not registered",
        toothNumber: selectedTooth,
        date: new Date().toLocaleString(),
        detectionCount: data.analysis?.detection_count ?? 0,
        model: data.analysis?.model || "YOLO Model"
      };

      setHistory(prev => {
  const updatedHistory = [historyEntry, ...prev];
  localStorage.setItem("dentalai_history", JSON.stringify(updatedHistory));
  return updatedHistory;
});

    } catch (err) {
      setError(err.message || "Unable to connect to DentalAI backend.");
    } finally {
      setLoading(false);
    }
  };

  const changeZoom = (type, amount) => {
    setZoom(prev => ({
      ...prev,
      [type]: Math.min(3, Math.max(0.5, prev[type] + amount))
    }));
  };

  const resetZoom = (type) => {
    setZoom(prev => ({ ...prev, [type]: 1 }));
  };

  const clearUploads = () => {
    setXrayFile(null);
    setHsiFile(null);
    setXrayPreview("");
    setHsiPreview("");
    setResult(null);
    setError("");
    setZoom({ xray: 1, hsi: 1 });
  };

  const pageDescription = {
    Dashboard: "Research dashboard and project overview.",
    "Diagnostics AI": "Dental image analysis workspace.",
    "New Analysis": "Upload images and run an analysis.",
    Patients: "Patient records workspace.",
    "Dataset Management": "Dental X-ray dataset and annotation explorer.",
    History: "Previous analysis workspace.",
    Reports: "Research report workspace.",
    "Adaptive Fusion": "Quality-guided RGB image fusion research module.",
    "Explainable AI": "YOLO prediction evidence and visualization."
  };

  const renderViewer = (type, src, title) => {
    if (!src) return null;

    return (
      <div className="image-viewer">
        <div className="viewer-toolbar">
          <button type="button" onClick={() => changeZoom(type, -0.25)}>−</button>
          <span>{Math.round(zoom[type] * 100)}%</span>
          <button type="button" onClick={() => changeZoom(type, 0.25)}>+</button>
          <button type="button" onClick={() => resetZoom(type)}>Reset</button>
          <button
  type="button"
  onClick={() => setViewer({ type, src, title })}
>
  Fullscreen
</button>
        </div>

        <div className="viewer-image-area">
          <img
            src={src}
            alt={title}
            style={{ transform: `scale(${zoom[type]})` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="app-container">

      {mobileMenuOpen && (
  <button
    className="sidebar-overlay"
    aria-label="Close navigation"
    onClick={() => setMobileMenuOpen(false)}
  />
)}

<aside className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">🦷</div>
          <div>
            <h2>DentalAI</h2>
            <span>Clinical Intelligence</span>
          </div>
        </div>

        <div className="profile">
          <div className="profile-avatar">AI</div>
          <div>
            <strong>DentalAI Research</strong>
            <span>Research Workspace</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <p className="nav-label">WORKSPACE</p>

          {navItems.map(item => (
            <button
              key={item.name}
              type="button"
              className={`nav-item ${activePage === item.name ? "active" : ""}`}
              onClick={() => {
  setActivePage(item.name);
  setMobileMenuOpen(false);
}}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <span className="status-dot"></span>
          Backend connection configured
        </div>
      </aside>

      <main className="main-content">
        <header className="top-header">
          <button
  className="mobile-menu-btn"
  type="button"
  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
  aria-label="Toggle navigation"
  aria-expanded={mobileMenuOpen}
>
  {mobileMenuOpen ? "✕" : "☰"}
</button>
          <div>
            <div className="breadcrumb">DentalAI / Workspace</div>
            <h1>{activePage}</h1>
          </div>

          <div className="header-right">
            <span className="header-badge">Research Prototype</span>
            <div className="header-avatar">AI</div>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-section">
            <div>
              <h2>
                {activePage === "Dashboard"
                  ? "Welcome to DentalAI"
                  : activePage}
              </h2>
              <p>{pageDescription[activePage]}</p>
            </div>

            <button
              className="primary-btn"
              type="button"
              onClick={() => {
                setActivePage("New Analysis");
                setError("");
              }}
            >
              + New Analysis
            </button>
          </section>

          {activePage === "Dashboard" && (
            <>
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    Dataset Images
                    <span className="stat-icon">▧</span>
                  </div>
                  <h3>926</h3>
                  <p>Dental X-ray images</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    Training Epochs
                    <span className="stat-icon">◉</span>
                  </div>
                  <h3>15</h3>
                  <p>Fine-tuning completed</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    Validation mAP50
                    <span className="stat-icon">↗</span>
                  </div>
                  <h3>69.8%</h3>
                  <p>Validation dataset</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    Test mAP50
                    <span className="stat-icon">⌁</span>
                  </div>
                  <h3>59.9%</h3>
                  <p>Held-out test dataset</p>
                </div>
              </div>

              <div className="metrics-note">
                <span>ℹ</span>
                <p>
                  Model metrics represent object detection performance on
                  dataset images. They do not represent clinical diagnostic
                  accuracy. DentalAI is an experimental research prototype.
                </p>
              </div>
            </>
          )}

          {activePage !== "Dashboard" && activePage !== "New Analysis" && (
            <div className="analysis-card">
              <div className="section-heading">
                <div>
                  <h3>{activePage}</h3>
                  <p>{pageDescription[activePage]}</p>
                </div>
              </div>

              {activePage === "Diagnostics AI" && (
                <div className="empty-result">
                  <div className="empty-result-icon">🦷</div>
                  <h4>Dental Image Analysis</h4>
                  <p>
                    Upload your X-ray and HSI images using the New Analysis
                    workspace to explore the available model workflow.
                  </p>
                  <button
                    className="primary-btn"
                    type="button"
                    onClick={() => setActivePage("New Analysis")}
                  >
                    Open Analysis Workspace
                  </button>
                </div>
              )}

              {activePage === "Patients" && (
                <div className="patients-section">
                  <div className="patient-toolbar">
                    <input
                      className="patient-search"
                      type="text"
                      placeholder="Search by Patient ID, name or phone..."
                      value={searchPatient}
                      onChange={e => setSearchPatient(e.target.value)}
                    />

                    <button
                      className="primary-btn"
                      type="button"
                      onClick={handleAddPatient}
                    >
                      + Add Patient
                    </button>
                  </div>

                  {showPatientForm && (
                    <form
                      className="patient-form"
                      onSubmit={handleSavePatient}
                    >
                      <h3>
                        {editingPatientId ? "Edit Patient" : "Add New Patient"}
                      </h3>

                      <div className="patient-form-grid">
                        <div className="input-group">
                          <label>Patient ID *</label>
                          <input
                            name="id"
                            value={patientForm.id}
                            onChange={handlePatientFormChange}
                            placeholder="Example: P001"
                            disabled={Boolean(editingPatientId)}
                            required
                          />
                        </div>

                        <div className="input-group">
                          <label>Full Name *</label>
                          <input
                            name="name"
                            value={patientForm.name}
                            onChange={handlePatientFormChange}
                            placeholder="Enter patient name"
                            required
                          />
                        </div>

                        <div className="input-group">
                          <label>Age *</label>
                          <input
                            type="number"
                            name="age"
                            value={patientForm.age}
                            onChange={handlePatientFormChange}
                            placeholder="Enter age"
                            min="1"
                            max="120"
                            required
                          />
                        </div>

                        <div className="input-group">
                          <label>Gender *</label>
                          <select
                            name="gender"
                            value={patientForm.gender}
                            onChange={handlePatientFormChange}
                            required
                          >
                            <option value="">Select Gender</option>
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>

                        <div className="input-group">
                          <label>Phone Number *</label>
                          <input
                            type="tel"
                            name="phone"
                            value={patientForm.phone}
                            onChange={handlePatientFormChange}
                            placeholder="Enter phone number"
                            required
                          />
                        </div>

                        <div className="input-group">
                          <label>Email</label>
                          <input
                            type="email"
                            name="email"
                            value={patientForm.email}
                            onChange={handlePatientFormChange}
                            placeholder="Enter email"
                          />
                        </div>

                        <div className="input-group full-width">
                          <label>Chief Complaint</label>
                          <textarea
                            name="complaint"
                            value={patientForm.complaint}
                            onChange={handlePatientFormChange}
                            placeholder="Describe dental problem"
                          />
                        </div>

                        <div className="input-group full-width">
                          <label>Medical History</label>
                          <textarea
                            name="medicalHistory"
                            value={patientForm.medicalHistory}
                            onChange={handlePatientFormChange}
                            placeholder="Enter medical history"
                          />
                        </div>

                        <div className="input-group full-width">
                          <label>Dental History</label>
                          <textarea
                            name="dentalHistory"
                            value={patientForm.dentalHistory}
                            onChange={handlePatientFormChange}
                            placeholder="Enter dental history"
                          />
                        </div>

                        <div className="input-group full-width">
                          <label>Allergies</label>
                          <textarea
                            name="allergies"
                            value={patientForm.allergies}
                            onChange={handlePatientFormChange}
                            placeholder="Mention allergies if any"
                          />
                        </div>

                        <div className="input-group full-width">
                          <label>Additional Notes</label>
                          <textarea
                            name="notes"
                            value={patientForm.notes}
                            onChange={handlePatientFormChange}
                            placeholder="Additional information"
                          />
                        </div>
                      </div>

                      <div className="patient-form-actions">
                        <button type="submit" className="primary-btn">
                          {editingPatientId ? "Update Patient" : "Save Patient"}
                        </button>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            setShowPatientForm(false);
                            setEditingPatientId(null);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="patient-grid">
                    {filteredPatients.length === 0 ? (
                      <div className="empty-result">
                        <h3>No Patients Found</h3>
                        <p>Add a new patient to manage their dental records.</p>
                      </div>
                    ) : (
                      filteredPatients.map(patient => (
                        <div className="patient-card" key={patient.id}>
                          <div className="patient-avatar">
                            {patient.name.charAt(0).toUpperCase()}
                          </div>

                          <div className="patient-details">
                            <h3>{patient.name}</h3>
                            <p>Patient ID: {patient.id}</p>

                            <div className="patient-detail">
                              Age: {patient.age} | Gender: {patient.gender}
                            </div>

                            <div className="patient-detail">
                              Phone: {patient.phone}
                            </div>

                            {patient.complaint && (
                              <div className="patient-detail">
                                Complaint: {patient.complaint}
                              </div>
                            )}
                          </div>

                          <div className="patient-actions">
                            <button
                              className="secondary-btn"
                              type="button"
                              onClick={() => handleEditPatient(patient)}
                            >
                              Edit
                            </button>

                            <button
                              className="secondary-btn"
                              type="button"
                              onClick={() => handleDeletePatient(patient.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
              
{activePage === "Dataset Management" && (
  <div className="workspace-card">
    <div className="section-heading">
      <div>
        <h3>Dental Dataset Overview</h3>
        <p>Manage and explore the dental image datasets.</p>
      </div>
      <span className="status-badge">Research Dataset</span>
    </div>

    <div className="result-summary-grid">
      <div className="info-card">
        <span>X-ray Images</span>
        <strong>926</strong>
      </div>
      <div className="info-card">
        <span>Colored Images</span>
        <strong>1017</strong>
      </div>
      <div className="info-card">
        <span>Annotation Files</span>
        <strong>1020</strong>
      </div>
    </div>

    <h3>Dataset Categories</h3>
    <div className="fusion-info-grid">
      <div className="info-card">
        <span>Category 01</span>
        <strong>Dental X-ray</strong>
        <p>Radiographic dental images</p>
      </div>
      <div className="info-card">
        <span>Category 02</span>
        <strong>Colored Images</strong>
        <p>Colored dental image dataset</p>
      </div>
    </div>

    <h3>Annotation Statistics</h3>
    <div className="result-summary-grid">
      <div className="info-card">
        <span>Cavity Annotations</span>
        <strong>296</strong>
        <p>Detected cavity labels</p>
      </div>
      <div className="info-card">
        <span>Pockets Annotations</span>
        <strong>678</strong>
        <p>Periodontal pocket labels</p>
      </div>
      <div className="info-card">
        <span>Total Annotations</span>
        <strong>974</strong>
        <p>Combined XML object labels</p>
      </div>
    </div>

    <div className="research-note">
      <strong>Annotation Classes</strong>
      <p>Cavity and Pockets</p>
      <p>XML annotation files are used for object detection training.</p>
    </div>

    <div className="section-heading">
      <div>
        <h3>Dataset Image Explorer</h3>
        <p>Browse images from the dental dataset.</p>
      </div>
      <span className="status-badge">{datasetTotal} Images</span>
    </div>

    <div className="fusion-info-grid">
      <button
        className="secondary-button"
        onClick={() => setDatasetCategory("xray")}
      >
        X-ray Images
      </button>
      <button
        className="secondary-button"
        onClick={() => setDatasetCategory("colored")}
      >
        Colored Images
      </button>
    </div>

    {datasetLoading && datasetImages.length === 0 && (
      <p>Loading dataset images...</p>
    )}

    {datasetError && (
      <p className="error-message">{datasetError}</p>
    )}

    <div className="dataset-image-grid">
  {datasetImages.map((image, index) => (
    <div className="info-card" key={image.filename || index}>
      <img
        src={`http://127.0.0.1:8000${image.image_url}`}
        alt="Dental dataset"
        onClick={() =>
          setViewer({
            type: "image",
            src: `http://127.0.0.1:8000${image.image_url}`,
            title: image.filename,
            annotations: image.annotations || []
          })
        }
        style={{ cursor: "pointer" }}
      />
      <p>{image.filename}</p>
      <p>
  Annotations: {image.annotation_count}
</p>

{image.annotations?.map((annotation, i) => (
  <p key={i}>
    {annotation.class_name}
  </p>
))}
    </div>
  ))}
</div>

    </div>
  )}



              {activePage === "History" && (
                <div className="history-section">
                  {history.length === 0 ? (
                    <div className="empty-result">
                      <div className="empty-result-icon">◷</div>
                      <h4>No Analysis History</h4>
                      <p>Run an analysis to save its details here.</p>
                    </div>
                  ) : (
                    <div className="patient-grid">
                      {history.map(item => (
                        <div className="patient-card" key={item.id}>
                          <div className="patient-avatar">AI</div>

                          <div className="patient-details">
                            <h3>{item.patientName}</h3>
                            <p>Patient ID: {item.patientId}</p>

                            <div className="patient-detail">
                              Selected Tooth: {item.toothNumber}
                            </div>

                            <div className="patient-detail">
                              Analysis Date: {item.date}
                            </div>

                            <div className="patient-detail">
                              Detection Count: {item.detectionCount}
                            </div>

                            <div className="patient-detail">
                              Model: {item.model}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              
{activePage === "Reports" && (
  <div className="workspace-card">
    <div className="section-heading">
      <div>
        <h3>DentalAI Analysis Reports</h3>
        <p>
          View and export your dental AI analysis report.
        </p>
      </div>
      <button
        className="primary-button"
        onClick={() => window.print()}
        disabled={!result}
      >
        Download PDF
      </button>
    </div>

    {!result ? (
      <div className="empty-result">
        <div className="empty-result-icon">▤</div>
        <h4>No Reports Available</h4>
        <p>
          Complete a dental analysis first to generate a report.
        </p>
      </div>
    ) : (
      <div className="report-content">
        <h2>DentalAI - Dental Analysis Report</h2>
        <p><strong>Patient ID:</strong> {patientId}</p>
        <p><strong>Tooth Number:</strong> {selectedTooth}</p>
        <p><strong>Model:</strong> {result.analysis?.model || "YOLO"}</p>
        <p>
          <strong>Detected Abnormalities:</strong>{" "}
          {result.analysis?.detection_count ?? 0}
        </p>

        <h3>Detection Details</h3>

        {result.analysis?.detections?.length > 0 ? (
          result.analysis.detections.map((item, index) => (
            <div key={index} className="detection-item">
              <p><strong>Finding:</strong> {item.class_name}</p>
              <p>
                <strong>Confidence:</strong>{" "}
                {(item.confidence * 100).toFixed(2)}%
              </p>
            </div>
          ))
        ) : (
          <p>No abnormal regions detected by the model.</p>
        )}

        <h3>Adaptive Fusion</h3>
        <p>
          {result.adaptive_fusion?.fused_image_data_url
            ? "Fused image generated successfully."
            : "Fusion image is not available."}
        </p>

        <h3>Explainable AI</h3>
        <p>
          Detected regions are presented using model-generated bounding boxes.
        </p>

        <p className="report-note">
          Research prototype output only. This report is not a clinical
          diagnosis and must be reviewed by a qualified dental professional.
        </p>
      </div>
    )}
  </div>
)}


              {activePage === "Adaptive Fusion" && (
                <div className="workspace-card">
                  <div className="section-heading">
                    <div>
                      <h3>Adaptive Fusion Workspace</h3>
                      <p>
                        Quality-guided fusion of X-ray and HSI input images.
                      </p>
                    </div>
                  </div>

                  <div className="fusion-info-grid">
                    <div className="info-card">
                      <span>Fusion Method</span>
                      <strong>{result?.adaptive_fusion?.method || "Adaptive Weighted Fusion"}</strong>
                    </div>
                    <div className="info-card">
                      <span>Input Modalities</span>
                      <strong>X-ray + HSI</strong>
                    </div>
                    <div className="info-card">
                      <span>Processing</span>
                      <strong>Image Quality Guided</strong>
                    </div>
                  </div>
      

                  {result?.adaptive_fusion && (
                    <div className="fusion-info-grid">
                      <div className="info-card">
                        <span>X-ray Weight</span>
                        <strong>
                          {(result.adaptive_fusion.xray_weight * 100).toFixed(1)}%
                        </strong>
                      </div>
                      <div className="info-card">
                        <span>HSI Weight</span>
                        <strong>
                          {(result.adaptive_fusion.hsi_weight * 100).toFixed(1)}%
                        </strong>
                      </div>
                      <div className="info-card">
                        <span>Fusion Status</span>
                        <strong>{result.adaptive_fusion.status}</strong>
                      </div>
                    </div>
                  )}

                  {result?.adaptive_fusion?.fused_image_data_url ? (
                    <div className="fusion-result">
                      <h4>Fused Dental Image</h4>
                      <img
                        src={result.adaptive_fusion.fused_image_data_url}
                        alt="Adaptive fused dental image"
                        style={{
                          width: "100%",
                          maxWidth: "650px",
                          borderRadius: "12px",
                          display: "block",
                          margin: "15px auto"
                        }}
                      />
                    </div>
                  ) : (
                    <div className="empty-result">
                      <div className="empty-result-icon">◉</div>
                      <h4>No Fusion Result Available</h4>
                      <p>
                        Upload both X-ray and HSI images and run an analysis
                        to view the fused image.
                      </p>
                      <button
                        className="primary-button"
                        onClick={() => setActivePage("New Analysis")}
                      >
                        Start New Analysis
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activePage === "Explainable AI" && (
                <div className="workspace-card">
                  <div className="section-heading">
                    <div>
                      <h3>Explainable AI Workspace</h3>
                      <p>
                        View detected regions and their confidence scores.
                      </p>
                    </div>
                  </div>

                  {result?.explainability?.detected_regions?.length > 0 ? (
                    <div className="detection-list">
                      {result.explainability.detected_regions.map(
                        (item, index) => (
                          <div className="detection-item" key={index}>
                            <div>
                              <strong>
                                {item.class_name || "Detected Region"}
                              </strong>
                              <p>
                                Confidence:{" "}
                                {(
                                  Number(item.confidence || 0) * 100
                                ).toFixed(1)}
                                %
                              </p>
                              <p>
                                Bounding Box:{" "}
                                {item.bounding_box?.join(", ") ||
                                  "Not available"}
                              </p>
                            </div>
                            <span className="status-badge">
                              Detected
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="empty-result">
                      <div className="empty-result-icon">✧</div>
                      <h4>No Explainability Data</h4>
                      <p>
                        Run a dental image analysis to view detected regions
                        and model confidence values.
                      </p>
                      <button
                        className="primary-button"
                        onClick={() => setActivePage("New Analysis")}
                      >
                        Start New Analysis
                      </button>
                    </div>
                  )}

                  <div className="research-note">
                    <strong>Research Note</strong>
                    <p>
                      This module displays YOLO detection regions and
                      confidence scores. It is a research visualization,
                      not a clinical diagnosis.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

              {(activePage === "New Analysis" ||
                activePage === "Dashboard") && (
                <div className="workspace-card">
                  <div className="section-heading">
                    <div>
                      <h3>New Dental Analysis</h3>
                      <p>
                        Upload dental images and run AI-assisted screening.
                      </p>
                    </div>
                    <span className="status-badge">Research Prototype</span>
                  </div>

                  <div className="analysis-form">
                    <div className="form-group">
                      <label>Patient ID</label>
                      <input
                        type="text"
                        value={patientId}
                        onChange={(e) => setPatientId(e.target.value)}
                        placeholder="Enter patient ID"
                      />
                    </div>

                    <div className="form-group">
                      <label>Select Tooth</label>
                      <select
                        value={selectedTooth}
                        onChange={(e) => setSelectedTooth(e.target.value)}
                      >
                        {teeth.map((tooth) => (
                          <option key={tooth} value={tooth}>
                            Tooth {tooth}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                 
<div className="upload-grid">
  <div className="upload-card">
    <h4>Dental X-ray Image</h4>
    <p>Upload the dental radiograph.</p>
    <input
      type="file"
      accept="image/*"
      onChange={(e) =>
        handleFileChange(e.target.files[0], "xray")
      }
    />
    {xrayPreview && (
      <img
        src={xrayPreview}
        alt="X-ray preview"
        className="upload-preview"
      />
    )}
  </div>

  <div className="upload-card">
    <h4>HSI Image</h4>
    <p>Upload the corresponding HSI image.</p>
    <input
      type="file"
      accept="image/*"
      onChange={(e) =>
        handleFileChange(e.target.files[0], "hsi")
      }
    />
    {hsiPreview && (
      <img
        src={hsiPreview}
        alt="HSI preview"
        className="upload-preview"
      />
    )}
  </div>
</div>

                  <div className="analysis-actions">
                    <button
                      className="primary-button"
                      onClick={handleAnalysis}
                      disabled={loading}
                    >
                      {loading ? "Analyzing..." : "Run AI Analysis"}
                    </button>
                    <button
                      className="secondary-button"
                      onClick={clearUploads}
                      disabled={loading}
                    >
                      Clear Images
                    </button>
                  </div>

                  {error && (
                    <div className="error-message">
                      {error}
                    </div>
                  )}

                  {result && (
                    <div className="analysis-results">
                      <div className="section-heading">
                        <div>
                          <h3>AI Detection Results</h3>
                          <p>
                            Analysis results for Patient {patientId},
                            Tooth {selectedTooth}.
                          </p>
                        </div>
                        <span className="status-badge">
                          Analysis Complete
                        </span>
                      </div>

                      <div className="result-summary-grid">
                        <div className="info-card">
                          <span>Total Detections</span>
                          <strong>
                            {result.analysis?.detections?.length || 0}
                          </strong>
                        </div>
                        <div className="info-card">
                          <span>Model</span>
                          <strong>
                            {result.analysis?.model || "YOLO11n"}
                          </strong>
                        </div>
                        <div className="info-card">
                          <span>Selected Tooth</span>
                          <strong>{selectedTooth}</strong>
                        </div>
                      </div>

                      {result.analysis?.annotated_xray_data_url && (
                        <div className="result-image">
                          <h4>Detection Visualization</h4>
                          <img
                            src={result.analysis.annotated_xray_data_url}
                            alt="AI detection visualization"
                            style={{
                              width: "100%",
                              maxWidth: "650px",
                              borderRadius: "12px",
                              display: "block",
                              margin: "15px auto"
                            }}
                          />
                        </div>
                      )}

                      <h4>Detected Abnormalities</h4>

                      {result.analysis?.detections?.length > 0 ? (
                        <div className="detection-list">
                          {result.analysis.detections.map(
                            (item, index) => (
                              <div
                                className="detection-item"
                                key={index}
                              >
                                <div>
                                  <strong>
                                    {item.class_name ||
                                      item.class ||
                                      item.name ||
                                      item.label ||
                                      "Detection"}
                                  </strong>
                                  <p>
                                    Confidence:{" "}
                                    {(
                                      Number(item.confidence || 0) *
                                      100
                                    ).toFixed(1)}
                                    %
                                  </p>
                                  <p>
                                    Bounding Box:{" "}
                                    {item.bbox_xyxy?.join(", ") ||
                                      "Not available"}
                                  </p>
                                </div>
                                <span className="status-badge">
                                  Detected
                                </span>
                              </div>
                            )
                          )}
                        </div>
                      ) : (
                        <div className="empty-result">
                          No abnormal regions were detected by the model.
                        </div>
                      )}

                      {result.adaptive_fusion
                        ?.fused_image_data_url && (
                        <div className="fusion-result">
                          <h4>Adaptive Fusion Result</h4>
                          <img
                            src={
                              result.adaptive_fusion
                                .fused_image_data_url
                            }
                            alt="Adaptive fused dental image"
                            style={{
                              width: "100%",
                              maxWidth: "650px",
                              borderRadius: "12px",
                              display: "block",
                              margin: "15px auto"
                            }}
                          />
                        </div>
                      )}

                      {result.explainability?.detected_regions
                        ?.length > 0 && (
                        <div className="explainability-result">
                          <h4>Explainable AI Results</h4>
                          {result.explainability.detected_regions.map(
                            (item, index) => (
                              <div
                                className="detection-item"
                                key={index}
                              >
                                <div>
                                  <strong>
                                    {item.class_name ||
                                      "Detected Region"}
                                  </strong>
                                  <p>
                                    Confidence:{" "}
                                    {(
                                      Number(item.confidence || 0) *
                                      100
                                    ).toFixed(1)}
                                    %
                                  </p>
                                  <p>
                                    Bounding Box:{" "}
                                    {item.bounding_box?.join(", ") ||
                                      "Not available"}
                                  </p>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      )}

                      <div className="research-note">
                        <strong>Research Prototype Notice</strong>
                        <p>
                          DentalAI provides AI-assisted research
                          visualization. Results must be reviewed by a
                          qualified dental professional and are not a
                          substitute for clinical diagnosis.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
             </div>
          </main>

          {viewer && (
            <div
              className="viewer-overlay"
              onClick={() => setViewer(null)}
            >
              <div
                className="viewer-content"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="viewer-close"
                  onClick={() => setViewer(null)}
                >
                  ×
                </button>
                <div className="viewer-toolbar">
                  <button
                    onClick={() =>
                      setZoom((prev) => ({
                        ...prev,
                        [viewer.type]: Math.max(
                          0.5,
                          prev[viewer.type] - 0.1
                        )
                      }))
                    }
                  >
                    −
                  </button>
                  <span>
                    {Math.round((zoom[viewer.type] || 1) * 100)}%
                  </span>
                  <button
                    onClick={() =>
                      setZoom((prev) => ({
                        ...prev,
                        [viewer.type]: Math.min(
                          3,
                          prev[viewer.type] + 0.1
                        )
                      }))
                    }
                  >
                    +
                  </button>
                </div>
                <div className="viewer-image-wrapper">
  <img
    src={viewer.src}
    alt="Expanded dental image"
    onError={() => console.log("Image load failed:", viewer.src)}
    style={{
      transform: `scale(${zoom[viewer.type] || 1})`
    }}
  />

  {viewer.annotations?.map((annotation, index) => {
    const box = annotation.bounding_box;

    return (
      <div
        key={index}
        className={`annotation-box ${annotation.class_name}`}
        style={{
          left: `${(Number(box.xmin) / 1024) * 100}%`,
          top: `${(Number(box.ymin) / 1024) * 100}%`,
          width: `${((Number(box.xmax) - Number(box.xmin)) / 1024) * 100}%`,
          height: `${((Number(box.ymax) - Number(box.ymin)) / 1024) * 100}%`
        }}
      >
        {annotation.class_name}
      </div>
    );
  })}
</div>
              </div>
            </div>
          )}
        </div>
      );
}

export default App;


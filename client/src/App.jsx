import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
  Activity, ArrowLeft, Baby, BookOpen, CalendarDays, Check, ChevronRight, Download,
  HeartPulse, Home, Leaf, LogOut, MessageCircle, Mic, MicOff, Plus, Search, ShieldCheck,
  Sparkles, Trash2, UserRound, Users, Wifi, WifiOff, X,
} from "lucide-react";
import { model } from "./firebase";
import { getCached, getSavedTopics, getPendingCount, queueMutation, setCached, setTopicSaved, syncPending } from "./offline";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001/api";
const api = axios.create({ baseURL: API });
const getTodayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

function parseVisitDraft(responseText) {
  const start = responseText.indexOf("{");
  const end = responseText.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI returned an invalid format. Please retry or fill the fields manually.");
  let draft;
  try {
    draft = JSON.parse(responseText.slice(start, end + 1));
  } catch {
    throw new Error("AI returned an invalid format. Please retry or fill the fields manually.");
  }
  if (
    !draft ||
    typeof draft.visitDate !== "string" ||
    typeof draft.notes !== "string" ||
    typeof draft.observations !== "string"
  ) {
    throw new Error("AI returned incomplete visit details. Please retry or fill the fields manually.");
  }
  const parsedDate = draft.visitDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.visitDate)
    ? new Date(`${draft.visitDate}T00:00:00.000Z`)
    : null;
  if (draft.visitDate && (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== draft.visitDate)) {
    throw new Error("AI returned an invalid visit date. Please retry or enter the date manually.");
  }
  return draft;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("asha_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const topics = [
  { id: "pregnancy", title: "Pregnancy Care", hindi: "गर्भावस्था देखभाल", icon: HeartPulse, color: "peach", summary: "Safe, simple care for every stage of pregnancy.", sections: [
    ["Prenatal care", "Attend regular antenatal check-ups and follow the advice of a qualified ANM or doctor."],
    ["Nutrition and rest", "Eat balanced meals, drink clean water, take prescribed supplements, and get adequate rest."],
    ["When to seek help", "Seek urgent medical care for severe bleeding, severe headache, fits, or difficulty breathing."],
  ]},
  { id: "menstrual", title: "Menstrual Health", hindi: "मासिक धर्म स्वास्थ्य", icon: Activity, color: "rose", summary: "Understand periods and hygienic menstrual care.", sections: [
    ["Healthy hygiene", "Change sanitary products regularly and wash hands before and after changing them."],
    ["Safe practices", "Use clean, comfortable menstrual products and dispose of them safely."],
    ["When to seek help", "Consult a health worker for very heavy bleeding, severe pain, or cycles that suddenly change."],
  ]},
  { id: "nutrition", title: "Nutrition", hindi: "पोषण", icon: Leaf, color: "sage", summary: "Build healthy meals for every family member.", sections: [
    ["Balanced plate", "Include whole grains, pulses, vegetables, fruit, dairy or alternatives, and adequate protein."],
    ["Iron-rich foods", "Pair green leafy vegetables and lentils with vitamin C-rich foods such as lemon or guava."],
    ["Anemia support", "Take supplements only as prescribed and consult an ANM or doctor for persistent weakness."],
  ]},
  { id: "newborn", title: "Newborn and Baby Care", hindi: "नवजात और शिशु देखभाल", icon: Baby, color: "blue", summary: "Essential care for babies in the first weeks.", sections: [
    ["Warmth and feeding", "Keep the baby warm and breastfeed on demand. Seek help if feeding is difficult."],
    ["Vaccination", "Follow the local immunization schedule and carry the vaccination card to every visit."],
    ["Urgent warning signs", "Seek immediate care for fever, difficulty feeding, fast or difficult breathing, or unusual sleepiness."],
  ]},
  { id: "hygiene", title: "Personal Hygiene", hindi: "व्यक्तिगत स्वच्छता", icon: ShieldCheck, color: "gold", summary: "Daily habits that protect health and dignity.", sections: [
    ["Handwashing", "Wash hands with soap after using the toilet and before preparing or eating food."],
    ["Clean water", "Use safe drinking water and keep water containers clean and covered."],
    ["Skin and oral care", "Bathe regularly, change undergarments daily, and brush teeth twice a day."],
  ]},
  { id: "womens-health", title: "Women's Health", hindi: "महिला स्वास्थ्य", icon: Users, color: "lavender", summary: "Preventive care and when to visit a health worker.", sections: [
    ["Regular screening", "Attend recommended check-ups and discuss family planning choices with a qualified provider."],
    ["Notice changes", "Ask for support if you notice unusual discharge, persistent pain, lumps, or bleeding."],
    ["Community support", "Speak with a trusted ANM or ASHA worker for confidential guidance and referrals."],
  ]},
];

function useAuth() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("asha_user")); } catch { return null; }
  });
  const logout = () => {
    localStorage.removeItem("asha_token");
    localStorage.removeItem("asha_user");
    setUser(null);
  };
  const login = (data) => {
    localStorage.setItem("asha_token", data.token);
    localStorage.setItem("asha_user", JSON.stringify(data.user));
    setUser(data.user);
  };
  return { user, login, logout };
}

function TopBar({ user, logout, compact = false }) {
  const navigate = useNavigate();
  const homePath = user?.role === "ASHA" ? "/asha" : user?.role === "Sakhi" ? "/sakhi" : "/";
  return (
    <header className="topbar">
      <button className="brand" onClick={() => navigate(homePath)} aria-label="AshaAssist home">
        <span className="brand-mark"><Leaf size={20} /></span>
        <span>Asha<span>Assist</span></span>
      </button>
      {!compact && user && (
        <div className="topbar-actions">
          <span className="user-chip"><UserRound size={16} /> {user.name}</span>
          <button className="logout-button" type="button" onClick={logout} aria-label="Log out"><LogOut size={16}/><span>Log out</span></button>
        </div>
      )}
    </header>
  );
}

function Landing() {
  const navigate = useNavigate();
  return (
    <main className="landing">
      <TopBar compact />
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={15} /> Health knowledge, made closer</div>
          <h1>Care that starts with <em>understanding.</em></h1>
          <p>AshaAssist brings reliable health education and community care tools together — even when the internet does not.</p>
          <div className="role-grid">
            <button className="role-card asha" onClick={() => navigate("/auth/asha")}>
              <span className="role-icon"><Users size={25} /></span>
              <span><strong>ASHA Worker</strong><small>Manage visits, households, and follow-ups</small></span>
              <ChevronRight className="role-arrow" size={20} />
            </button>
            <button className="role-card sakhi" onClick={() => navigate("/auth/sakhi")}>
              <span className="role-icon"><HeartPulse size={25} /></span>
              <span><strong>Sakhi</strong><small>Learn health topics and ask for guidance</small></span>
              <ChevronRight className="role-arrow" size={20} />
            </button>
          </div>
        </div>
        <div className="hero-visual">
          <img className="hero-image" src="/main.png" alt="An ASHA worker sharing health information with a community member" />
          <div className="floating-card"><Leaf size={18} /><span><b>Offline ready</b><small>Your health library</small></span></div>
        </div>
      </section>
    </main>
  );
}

function AuthPage({ role, onLogin }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", mobile: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isAsha = role === "asha";

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (mode === "register" && form.password !== form.confirm) return setError("Passwords do not match");
    if (form.password.length < 8) return setError("Password must be at least 8 characters");
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const selectedRole = isAsha ? "ASHA" : "Sakhi";
      const payload = mode === "register"
        ? { name: form.name, email: form.email, mobile: form.mobile, password: form.password, role: selectedRole }
        : { email: form.email, password: form.password, role: selectedRole };
      const { data } = await api.post(endpoint, payload);
      onLogin(data);
      navigate(data.user.role === "ASHA" ? "/asha" : "/sakhi");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to connect to the server");
    } finally { setBusy(false); }
  };

  return (
    <main className="auth-page">
      <TopBar compact />
      <section className="auth-shell">
        <button className="back-link" onClick={() => navigate("/")}><ArrowLeft size={17} /> Back</button>
        <div className="auth-card">
          <span className={`auth-badge ${isAsha ? "sage" : "peach"}`}>{isAsha ? <Users /> : <HeartPulse />}</span>
          <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
          <p>{isAsha ? "ASHA Worker" : "Sakhi"} · {mode === "login" ? "Sign in to continue" : "Join AshaAssist"}</p>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={submit}>
            {mode === "register" && <label>Full name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>}
            <label>Email address<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
            {mode === "register" && <label>Mobile number <small>(optional)</small><input type="tel" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></label>}
            <label>Password<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
            {mode === "register" && <label>Confirm password<input type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required /></label>}
            <button className="primary-button" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          <button className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
            {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </div>
      </section>
    </main>
  );
}

function Protected({ user, role, children }) {
  if (!user) return <Navigate to="/" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === "ASHA" ? "/asha" : "/sakhi"} replace />;
  return children;
}

function AshaDashboard({ user, logout }) {
  const [tab, setTab] = useState("overview");
  const [households, setHouseholds] = useState([]);
  const [visits, setVisits] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);

  const load = async () => {
    const resources = [
      { key: "households", request: api.get("/households"), update: setHouseholds },
      { key: "visits", request: api.get("/visits"), update: setVisits },
      { key: "followups", request: api.get("/followups"), update: setFollowUps },
    ];
    const results = await Promise.allSettled(resources.map(({ request }) => request));
    const errors = [];
    for (const [index, result] of results.entries()) {
      const { key, update } = resources[index];
      if (result.status === "fulfilled") {
        update(result.value.data);
        await setCached(key, result.value.data);
      } else {
        const cached = await getCached(key);
        update(cached || []);
        errors.push(result.reason);
      }
    }
    setError(errors.length
      ? errors[0]?.response?.data?.message || "Some records are offline. Cached data is shown and changes will sync when connected."
      : "");
    setPendingCount(await getPendingCount());
  };
  useEffect(() => {
    if (navigator.onLine) {
      syncPending(API).finally(load);
    } else {
      load();
    }
    const handleOnline = async () => {
      setOnline(true);
      await syncPending(API);
      setPendingCount(await getPendingCount());
      await load();
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const completeFollowUp = async (record) => {
    if (!navigator.onLine) {
      const updated = followUps.map((item) => item._id === record._id ? {...item, status:"completed", _offline:true} : item);
      setFollowUps(updated);
      await setCached("followups", updated);
      if (!record._offline) {
        await queueMutation({ method:"PUT", url:`/followups/${record._id}`, body:{status:"completed"} });
      }
      setPendingCount(await getPendingCount());
      return;
    }
    try {
      await api.put(`/followups/${record._id}`, { status: "completed" });
      load();
    } catch (err) {
      if (!err.response) {
        const updated = followUps.map((item) => item._id === record._id ? {...item, status:"completed", _offline:true} : item);
        setFollowUps(updated); await setCached("followups", updated);
        if (!record._offline) {
          await queueMutation({ method:"PUT", url:`/followups/${record._id}`, body:{status:"completed"} });
        }
        setPendingCount(await getPendingCount());
      } else setError(err.response?.data?.message || "Could not update follow-up");
    }
  };

  const remove = async (path, id) => {
    if (!window.confirm("Delete this record?")) return;
    if (!navigator.onLine) {
      const key = path === "households" ? "households" : path === "visits" ? "visits" : "followups";
      const existing = await getCached(key) || [];
      const selected = existing.find((item) => item._id === id);
      await setCached(key, existing.filter((item) => item._id !== id));
      if (!selected?._offline) {
        await queueMutation({ method:"DELETE", url:`/${path}/${id}` });
      }
      setPendingCount(await getPendingCount());
      load();
      return;
    }
    try { await api.delete(`/${path}/${id}`); load(); }
    catch (err) { setError(err.response?.data?.message || "Could not delete record"); }
  };

  const filtered = households.filter((h) =>
    `${h.householdIdentifier} ${h.village}`.toLowerCase().includes(query.toLowerCase())
  );
  const pending = followUps.filter((f) => f.status === "pending");

  return (
    <main className="app-shell">
      <TopBar user={user} logout={logout} />
      {!online && <div className="online-banner offline"><WifiOff size={16}/> Offline mode · {pendingCount ? `${pendingCount} pending changes` : "Local records available"}</div>}
      <div className="asha-layout">
        <aside className="sidebar">
          <nav>
            {[["overview","Field dashboard",Home],["households","Households",Users],["visits","Visits",CalendarDays],["followups","Follow-ups",Check],["chat","Field assistant",MessageCircle]].map(([id,label,Icon]) =>
              <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}><Icon size={18}/>{label}</button>
            )}
          </nav>
          <div className="sync-status"><span /> {online ? "Online · changes sync automatically" : `${pendingCount} changes waiting to sync`}</div>
        </aside>
        <section className="dashboard">
          {error && <div className="form-error">{error}</div>}
          {tab === "overview" && <>
            <div className="section-heading"><div><small>ASHA FIELD WORKSPACE</small><h1>Namaste, {user.name.split(" ")[0]}</h1><p className="dashboard-intro">Household visits, community records, follow-ups and field guidance in one place.</p></div><button className="primary-button small" onClick={() => setTab("visits")}><Plus size={17}/> Record a visit</button></div>
            <div className="stat-grid">
              <Stat label="Households" value={households.length} icon={Users} tone="sage"/>
              <Stat label="Total visits" value={visits.length} icon={CalendarDays} tone="peach"/>
              <Stat label="Pending" value={pending.length} icon={Activity} tone="rose"/>
              <Stat label="Completed" value={followUps.length - pending.length} icon={Check} tone="gold"/>
            </div>
            <div className="dashboard-grid">
              <div className="panel"><div className="panel-heading"><h3>Recent visits</h3><button onClick={() => setTab("visits")}>View all</button></div>
                {visits.length ? visits.slice(0,4).map((v) => <div className="activity-row" key={v._id}><span className="activity-icon"><CalendarDays size={16}/></span><div><b>{v.household?.householdIdentifier || "Household visit"}</b><small>{new Date(v.visitDate).toLocaleDateString()}</small></div></div>) : <Empty text="No visits recorded yet" />}
              </div>
              <div className="panel"><div className="panel-heading"><h3>Upcoming follow-ups</h3><button onClick={() => setTab("followups")}>View all</button></div>
                {pending.length ? pending.slice(0,4).map((f) => <div className="activity-row" key={f._id}><span className="activity-icon rose"><Check size={16}/></span><div><b>{f.description}</b><small>{f.household?.householdIdentifier} · {new Date(f.dueDate).toLocaleDateString()}</small></div></div>) : <Empty text="No pending follow-ups" />}
              </div>
            </div>
            <div className="field-actions">
              <button onClick={() => setTab("visits")}><CalendarDays size={19}/><span><b>Record a visit</b><small>Log today’s household check-in</small></span><ChevronRight size={17}/></button>
              <button onClick={() => setTab("followups")}><Check size={19}/><span><b>Plan a follow-up</b><small>Keep a reminder for the next visit</small></span><ChevronRight size={17}/></button>
              <button onClick={() => setTab("chat")}><MessageCircle size={19}/><span><b>Ask field assistant</b><small>Get general health and referral guidance</small></span><ChevronRight size={17}/></button>
            </div>
          </>}
          {tab === "households" && <HouseholdPanel households={filtered} query={query} setQuery={setQuery} reload={load} remove={remove}/>}
          {tab === "visits" && <VisitPanel households={households} visits={visits} reload={load} remove={remove} online={online} addHousehold={() => setTab("households")}/>}
          {tab === "followups" && <FollowUpPanel households={households} followUps={followUps} reload={load} remove={remove} complete={completeFollowUp}/>}
          {tab === "chat" && <ChatPanel online={online} audience="ASHA"/>}
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value, icon: Icon, tone }) {
  return <div className="stat-card"><span className={`stat-icon ${tone}`}><Icon size={20}/></span><div><small>{label}</small><strong>{value}</strong></div></div>;
}
function Empty({ text }) { return <div className="empty-state"><Leaf size={24}/><p>{text}</p></div>; }

function Modal({ title, onClose, children }) {
  return <div className="modal-backdrop"><div className="modal"><div className="modal-heading"><h2>{title}</h2><button onClick={onClose}><X size={18}/></button></div>{children}</div></div>;
}

function HouseholdPanel({ households, query, setQuery, reload, remove }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ householdIdentifier:"", village:"", familyMembersCount:"", notes:"" });
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    const body = {...form, familyMembersCount:Number(form.familyMembersCount)};
    if (!navigator.onLine) {
      const existing = (await getCached("households")) || [];
      const localRecord = {...body, _id:`local-${crypto.randomUUID()}`, assignedWorker:"local", _offline:true};
      await setCached("households", [localRecord, ...existing]);
      await queueMutation({ method:"POST", url:"/households", body });
      setOpen(false); setForm({householdIdentifier:"",village:"",familyMembersCount:"",notes:""}); reload();
      return;
    }
    try { await api.post("/households", body); setOpen(false); setForm({householdIdentifier:"",village:"",familyMembersCount:"",notes:""}); reload(); }
    catch (err) {
      if (!err.response) {
        const existing = (await getCached("households")) || [];
        await setCached("households", [{...body, _id:`local-${crypto.randomUUID()}`, _offline:true}, ...existing]);
        await queueMutation({ method:"POST", url:"/households", body });
        setOpen(false); reload();
      } else setError(err.response?.data?.message || "Could not add household");
    }
  };
  return <>
    <div className="section-heading"><div><small>COMMUNITY RECORDS</small><h1>Households</h1></div><button className="primary-button small" onClick={() => setOpen(true)}><Plus size={17}/> Add household</button></div>
    <div className="search-box"><Search size={18}/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search household or village"/></div>
    <div className="record-list">{households.map((h)=><div className="record-row" key={h._id}><span className="record-icon"><Home size={18}/></span><div className="record-main"><b>{h.householdIdentifier}</b><small>{h.village} · {h.familyMembersCount} family members</small></div><button className="delete-button" onClick={()=>remove("households",h._id)}><Trash2 size={16}/></button></div>)}</div>
    {open && <Modal title="Add a household" onClose={()=>setOpen(false)}><form className="modal-form" onSubmit={submit}>
      {error && <div className="form-error">{error}</div>}
      <label>Household ID<input required value={form.householdIdentifier} onChange={(e)=>setForm({...form,householdIdentifier:e.target.value})}/></label>
      <label>Village / locality<input required value={form.village} onChange={(e)=>setForm({...form,village:e.target.value})}/></label>
      <label>Family members<input required type="number" min="1" value={form.familyMembersCount} onChange={(e)=>setForm({...form,familyMembersCount:e.target.value})}/></label>
      <label>Notes<textarea value={form.notes} onChange={(e)=>setForm({...form,notes:e.target.value})}/></label>
      <button className="primary-button">Save household</button>
    </form></Modal>}
  </>;
}

function VisitPanel({ households, visits, reload, remove, online, addHousehold }) {
  const [open,setOpen]=useState(false);
  const [form,setForm]=useState({household:"",visitDate:getTodayDate(),notes:"",observations:""});
  const [visitDescription,setVisitDescription]=useState("");
  const [formatting,setFormatting]=useState(false);
  const [formatSource,setFormatSource]=useState("");
  const [isListening,setIsListening]=useState(false);
  const [startingVoice,setStartingVoice]=useState(false);
  const [voiceMode,setVoiceMode]=useState("");
  const [preparingVoice,setPreparingVoice]=useState(false);
  const [offlineVoiceState,setOfflineVoiceState]=useState("unknown");
  const [speechLanguage,setSpeechLanguage]=useState("hi-IN");
  const [speechPreview,setSpeechPreview]=useState("");
  const [speechError,setSpeechError]=useState("");
  const recognitionRef=useRef(null);
  const [error,setError]=useState("");
  const selectableHouseholds=households.filter(h=>!h._offline);
  const speechOptions=(language)=>({langs:[language],processLocally:true,quality:"dictation"});
  const getSpeechRecognition=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
  const checkOfflineVoice=async(language=speechLanguage)=>{
    const SpeechRecognition=getSpeechRecognition();
    if(!SpeechRecognition||typeof SpeechRecognition.available!=="function"){
      setOfflineVoiceState("unsupported");
      return "unsupported";
    }
    setOfflineVoiceState("checking");
    try{
      const state=await SpeechRecognition.available(speechOptions(language));
      setOfflineVoiceState(state);
      return state;
    }catch(err){
      setOfflineVoiceState("unsupported");
      setSpeechError(err.message||"Could not check on-device speech recognition support.");
      return "unsupported";
    }
  };
  const prepareOfflineVoice=async()=>{
    const SpeechRecognition=getSpeechRecognition();
    if(!online){
      setSpeechError("Connect to the internet once to download this language pack, then voice typing can work offline.");
      return;
    }
    if(!SpeechRecognition||typeof SpeechRecognition.install!=="function"){
      setOfflineVoiceState("unsupported");
      setSpeechError("This browser doesn't support downloadable on-device speech recognition. You can type the visit description instead.");
      return;
    }
    setPreparingVoice(true);setSpeechError("");
    try{
      const options=speechOptions(speechLanguage);
      const state=await SpeechRecognition.available(options);
      if(state==="unavailable")throw new Error(`On-device voice recognition isn't available for ${speechLanguage}. Choose another language or type instead.`);
      if(state!=="available"){
        const installed=await SpeechRecognition.install(options);
        if(!installed)throw new Error("The offline speech language pack could not be installed. Try again while online.");
      }
      const ready=await SpeechRecognition.available(options);
      setOfflineVoiceState(ready);
      if(ready!=="available")throw new Error("The language pack is not ready yet. Try again in a moment.");
      setSpeechError("Offline voice typing is ready for this language.");
    }catch(err){
      setSpeechError(err.message||"Could not prepare offline voice typing.");
    }finally{setPreparingVoice(false);}
  };
  const finishSave=()=>{
    recognitionRef.current?.stop();
    recognitionRef.current=null;
    setIsListening(false);
    setStartingVoice(false);
    setVoiceMode("");
    setOpen(false);
    setForm({household:"",visitDate:getTodayDate(),notes:"",observations:""});
    setVisitDescription("");
    setFormatSource("");
    setError("");
  };
  const toggleVoiceInput=(mode)=>{
    if(isListening){
      if(voiceMode===mode)recognitionRef.current?.stop();
      return;
    }
    if(startingVoice)return;
    const SpeechRecognition=getSpeechRecognition();
    if(!SpeechRecognition){
      setSpeechError("Speech recognition isn't supported in this browser. You can type the visit description instead.");
      return;
    }
    if(mode==="online"&&!online){
      setSpeechError("Online voice transcription needs an internet connection. Use offline voice if its language pack is ready, or type instead.");
      return;
    }
    if(mode==="local"&&offlineVoiceState!=="available"){
      setSpeechError(offlineVoiceState==="unavailable"
        ? `On-device voice recognition isn't available for ${speechLanguage} on this browser.`
        : offlineVoiceState==="checking"
          ? "Checking offline voice support. Try again in a moment."
          : `Prepare the ${speechLanguage} language pack while online before using voice typing offline.`);
      return;
    }
    setStartingVoice(true);
    setSpeechError("");
    try{
      const recognition=new SpeechRecognition();
      if(mode==="local"&&!("processLocally" in recognition)){
        setStartingVoice(false);
        setSpeechError("This browser cannot guarantee on-device speech recognition. Use online voice or type instead.");
        return;
      }
      recognition.lang=speechLanguage;
      recognition.processLocally=mode==="local";
      recognition.continuous=true;
      recognition.interimResults=true;
      recognition.onstart=()=>{setIsListening(true);setStartingVoice(false);setVoiceMode(mode);};
      recognition.onresult=event=>{
        let finalText="";
        let interimText="";
        for(let index=event.resultIndex;index<event.results.length;index+=1){
          const transcript=event.results[index][0].transcript;
          if(event.results[index].isFinal)finalText+=transcript;
          else interimText+=transcript;
        }
        setSpeechPreview(interimText);
        if(finalText.trim()){
          setVisitDescription(current=>`${current.trimEnd()}${current.trim()?" ":""}${finalText.trim()}`);
          setFormatSource("");
        }
      };
      recognition.onerror=event=>{
        setStartingVoice(false);
        const messages={
          "not-allowed":"Microphone access is blocked. Allow microphone access in your browser settings.",
          "language-not-supported":mode==="local"
            ? `The offline ${speechLanguage} language pack is not installed. Prepare it while online, then try again.`
            : `The browser's online speech service doesn't support ${speechLanguage}. Choose another language.`,
          "service-not-allowed":mode==="local"
            ? "On-device speech recognition is unavailable in this browser."
            : "The browser's online speech service is unavailable.",
          "network":mode==="online"
            ? "Online voice transcription needs a working internet connection."
            : "On-device voice recognition failed. Check that the local language pack is ready and try again.",
          "no-speech":"No speech was detected. Tap the microphone and try again.",
        };
        setSpeechError(messages[event.error]||"Voice typing stopped unexpectedly. Please try again or type instead.");
      };
      recognition.onend=()=>{
        recognitionRef.current=null;
        setIsListening(false);
        setStartingVoice(false);
        setVoiceMode("");
        setSpeechPreview("");
      };
      recognitionRef.current=recognition;
      recognition.start();
    }catch(err){
      recognitionRef.current=null;
      setIsListening(false);
      setStartingVoice(false);
      setSpeechError(err.message||"Could not start voice typing. Check microphone access and try again.");
    }
  };
  useEffect(()=>()=>recognitionRef.current?.stop(),[]);
  const closeVisitModal=()=>{
    recognitionRef.current?.stop();
    recognitionRef.current=null;
    setIsListening(false);
    setStartingVoice(false);
    setVoiceMode("");
    setOpen(false);
  };
  const formatVisit=async()=>{
    if(!visitDescription.trim()||formatting)return;
    setFormatting(true);setError("");setFormatSource("");
    try{
      const result=await model.generateContent({
        contents:[{role:"user",parts:[{text:`Organize this ASHA household visit description into a draft record. Return only JSON with exactly these string fields: visitDate (YYYY-MM-DD, or empty string if no date is stated or can be safely determined), notes, observations. Use today's local date ${getTodayDate()} only to interpret clear relative dates like today or yesterday. Do not invent facts, diagnoses, treatments, measurements, or actions. Keep the original language of the description. Put reported concerns and activities in notes; put only directly observed facts in observations. Leave a field empty if the description does not support it. Do not include names, phone numbers, or other identifying details in the result. Description: ${visitDescription.trim()}`}]}],
        generationConfig:{
          responseMimeType:"application/json",
          responseJsonSchema:{
            type:"object",
            properties:{
              visitDate:{type:"string"},
              notes:{type:"string"},
              observations:{type:"string"},
            },
            required:["visitDate","notes","observations"],
          },
        },
      });
      const draft=parseVisitDraft(result.response.text());
      setForm(current=>({
        ...current,
        visitDate:draft.visitDate||current.visitDate,
        notes:draft.notes,
        observations:draft.observations,
      }));
      setFormatSource(result.response.inferenceSource==="on_device"?"Gemini Nano on this device":"Firebase cloud AI");
    }catch(err){
      setError(err?.code
        ? navigator.onLine
          ? getCloudErrorMessage(err)
          : "Offline AI isn't ready. Prepare Gemini Nano while online, then try again. Your text is unchanged."
        : err.message||"Could not format visit. Your text is unchanged; please retry or fill the fields manually.");
    }finally{setFormatting(false);}
  };
  const submit=async(e)=>{
    e.preventDefault();
    if(formatting||isListening)return;
    if(!form.household){
      setError("Select a saved household before saving the visit.");
      return;
    }
    if(!visitDescription.trim()){
      setError("Describe the visit before saving.");
      return;
    }
    if(!navigator.onLine){
      const existing=(await getCached("visits"))||[];
      const household=households.find(h=>h._id===form.household);
      await setCached("visits",[{
        _id:`local-${crypto.randomUUID()}`, ...form, household, _offline:true,
      },...existing]);
      await queueMutation({method:"POST",url:"/visits",body:form});
      finishSave();reload();return;
    }
    try{await api.post("/visits",form);finishSave();reload();}
    catch(err){
      if(!err.response){
        const existing=(await getCached("visits"))||[];
        const household=households.find(h=>h._id===form.household);
        await setCached("visits",[...existing,{_id:`local-${crypto.randomUUID()}`,...form,household,_offline:true}]);
        await queueMutation({method:"POST",url:"/visits",body:form});finishSave();reload();
      }else setError(err.response?.data?.message||"Could not save visit");
    }
  };
  return <>
    <div className="section-heading"><div><small>FIELD ACTIVITY</small><h1>Household visits</h1></div><button className="primary-button small" onClick={()=>{setOpen(true);void checkOfflineVoice();}}><Plus size={17}/> Record visit</button></div>
    <div className="record-list">{visits.map(v=><div className="record-row" key={v._id}><span className="record-icon peach"><CalendarDays size={18}/></span><div className="record-main"><b>{v.household?.householdIdentifier||"Household"}</b><small>{new Date(v.visitDate).toLocaleDateString()} · {v.notes||"No notes"}</small></div><button className="delete-button" onClick={()=>remove("visits",v._id)}><Trash2 size={16}/></button></div>)}</div>
    {open&&<Modal title="Record a visit" onClose={closeVisitModal}><form className="modal-form" onSubmit={submit}>
      {error&&<div className="form-error">{error}</div>}
      {selectableHouseholds.length
        ? <label>Household<select required value={form.household} onChange={e=>setForm({...form,household:e.target.value})}><option value="">Select household</option>{selectableHouseholds.map(h=> <option value={h._id} key={h._id}>{h.householdIdentifier} · {h.village}</option>)}</select></label>
        : <div className="visit-household-empty"><p>{households.length ? "Your offline households need to sync before they can be linked to a visit." : "No saved households are available. Add a household before recording a visit."}</p><button className="primary-button small" type="button" onClick={addHousehold}>Go to Households</button></div>}
      <label>Visit description<textarea required value={visitDescription} onChange={e=>{setVisitDescription(e.target.value);setFormatSource("");}} placeholder="Write or speak the visit in your own words. Include what was discussed, activities done, and anything you observed."/></label>
      <div className="voice-input-controls">
        <label>Voice language<select value={speechLanguage} onChange={e=>{setSpeechLanguage(e.target.value);setSpeechError("");void checkOfflineVoice(e.target.value);}} disabled={isListening||startingVoice||preparingVoice}><option value="hi-IN">Hindi</option><option value="en-IN">English (India)</option><option value="en-US">English (US)</option></select></label>
        <div className="voice-input-buttons">
          {offlineVoiceState==="available"&&<button className={`voice-input-button ${isListening&&voiceMode==="local"?"listening":""}`} type="button" onClick={()=>toggleVoiceInput("local")} disabled={startingVoice||preparingVoice||(isListening&&voiceMode!=="local")} aria-pressed={isListening&&voiceMode==="local"}><span>{isListening&&voiceMode==="local"?<MicOff size={17}/>:<Mic size={17}/>}</span>{isListening&&voiceMode==="local"?"Stop offline":startingVoice?"Starting…":"Speak offline"}</button>}
          <button className={`voice-input-button ${isListening&&voiceMode==="online"?"listening":""}`} type="button" onClick={()=>toggleVoiceInput("online")} disabled={!online||startingVoice||(isListening&&voiceMode!=="online")} aria-pressed={isListening&&voiceMode==="online"}><span>{isListening&&voiceMode==="online"?<MicOff size={17}/>:<Mic size={17}/>}</span>{isListening&&voiceMode==="online"?"Stop online":startingVoice?"Starting…":"Speak online"}</button>
        </div>
      </div>
      {offlineVoiceState==="available"&&<p className="voice-preview">Offline {speechLanguage} voice typing is ready. Speech is processed on this device.</p>}
      {offlineVoiceState==="checking"&&<p className="voice-preview">Checking on-device voice support…</p>}
      {offlineVoiceState==="unavailable"&&<p className="voice-error">On-device voice typing isn't available for this language on this browser.</p>}
      {offlineVoiceState==="unavailable"&&speechLanguage==="en-IN"&&<button className="voice-prepare-button" type="button" onClick={()=>{setSpeechLanguage("en-US");setSpeechError("");void checkOfflineVoice("en-US");}}>Check English (US) offline pack</button>}
      {offlineVoiceState==="unsupported"&&<p className="voice-error">This browser doesn't support on-device voice typing. You can type the visit description instead.</p>}
      {offlineVoiceState==="downloadable"&&online&&<button className="voice-prepare-button" type="button" onClick={prepareOfflineVoice} disabled={preparingVoice}>{preparingVoice?"Preparing offline voice…":`Prepare ${speechLanguage} offline voice`}</button>}
      {offlineVoiceState==="downloadable"&&!online&&<p className="voice-error">Connect to the internet once to download the language pack for offline voice typing.</p>}
      {offlineVoiceState==="downloading"&&<button className="voice-prepare-button" type="button" onClick={prepareOfflineVoice} disabled={preparingVoice}>{preparingVoice?"Preparing offline voice…":`Finish preparing ${speechLanguage}`}</button>}
      {preparingVoice&&<p className="voice-preview">Downloading the on-device speech language pack…</p>}
      {speechPreview&&<p className="voice-preview">Hearing: {speechPreview}</p>}
      {speechError&&<p className="voice-error">{speechError}</p>}
      <p className="visit-ai-help">AI can organize the date, notes, and observations for you. Avoid names, phone numbers, Aadhaar numbers, or other identifying details. When online, text may be processed by Firebase cloud AI. Offline voice typing needs a one-time language-pack download while online; speech is then processed on this device only. Online voice sends audio to your browser's speech service for transcription. Review the draft before saving.</p>
      <button className="primary-button format-visit-button" type="button" onClick={formatVisit} disabled={formatting||isListening||!visitDescription.trim()}><Sparkles size={16}/>{formatting?"Organizing visit…":"Organize with AI"}</button>
      {formatSource&&<p className="visit-ai-source">Draft organized by {formatSource}. Please review and edit before saving.</p>}
      <label>Visit date<input required type="date" value={form.visitDate} onChange={e=>setForm({...form,visitDate:e.target.value})}/></label>
      <label>Visit notes<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      <label>Observations<textarea value={form.observations} onChange={e=>setForm({...form,observations:e.target.value})}/></label>
      <button className="primary-button" disabled={formatting||isListening||!selectableHouseholds.length||!form.household}>Save visit</button>
    </form></Modal>}
  </>;
}

function FollowUpPanel({ households, followUps, reload, remove, complete }) {
  const [open,setOpen]=useState(false);
  const [form,setForm]=useState({household:"",description:"",dueDate:""});
  const [error,setError]=useState("");
  const submit=async(e)=>{
    e.preventDefault();
    if(!navigator.onLine){
      const existing=(await getCached("followups"))||[];
      const household=households.find(h=>h._id===form.household);
      await setCached("followups",[{
        _id:`local-${crypto.randomUUID()}`, ...form, household, status:"pending", _offline:true,
      },...existing]);
      await queueMutation({method:"POST",url:"/followups",body:form});
      setOpen(false);reload();return;
    }
    try{await api.post("/followups",form);setOpen(false);reload();}
    catch(err){
      if(!err.response){
        const existing=(await getCached("followups"))||[];
        const household=households.find(h=>h._id===form.household);
        await setCached("followups",[...existing,{
          _id:`local-${crypto.randomUUID()}`,...form,household,status:"pending",_offline:true,
        }]);
        await queueMutation({method:"POST",url:"/followups",body:form});setOpen(false);reload();
      }else setError(err.response?.data?.message||"Could not save follow-up");
    }
  };
  return <>
    <div className="section-heading"><div><small>CARE REMINDERS</small><h1>Follow-ups</h1></div><button className="primary-button small" onClick={()=>setOpen(true)}><Plus size={17}/> Add follow-up</button></div>
    <div className="record-list">{followUps.map(f=><div className="record-row" key={f._id}><button className={`follow-check ${f.status==="completed"?"done":""}`} onClick={()=>f.status==="pending"&&complete(f)}><Check size={15}/></button><div className="record-main"><b>{f.description}</b><small>{f.household?.householdIdentifier||"Household"} · Due {new Date(f.dueDate).toLocaleDateString()}</small></div><button className="delete-button" onClick={()=>remove("followups",f._id)}><Trash2 size={16}/></button></div>)}</div>
    {open&&<Modal title="Create a follow-up" onClose={()=>setOpen(false)}><form className="modal-form" onSubmit={submit}>
      {error&&<div className="form-error">{error}</div>}<label>Household<select required value={form.household} onChange={e=>setForm({...form,household:e.target.value})}><option value="">Select household</option>{households.filter(h=>!h._offline).map(h=><option value={h._id} key={h._id}>{h.householdIdentifier}</option>)}</select></label><label>Due date<input required type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})}/></label><label>Description<textarea required value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><button className="primary-button">Save follow-up</button>
    </form></Modal>}
  </>;
}

function SakhiDashboard({ user, logout }) {
  const [tab, setTab] = useState("home");
  const [online,setOnline]=useState(navigator.onLine);
  useEffect(()=>{const on=()=>setOnline(true),off=()=>setOnline(false);window.addEventListener("online",on);window.addEventListener("offline",off);return()=>{window.removeEventListener("online",on);window.removeEventListener("offline",off);}},[]);
  return <main className="app-shell sakhi-shell">
    <TopBar user={user} logout={logout}/>
    <div className={`online-banner ${online?"":"offline"}`}>{online?<Wifi size={16}/>:<WifiOff size={16}/>} {online?"You are online":"Offline mode · Saved topics are available"}</div>
    <div className="sakhi-layout">
      <aside className="sakhi-side">
        <nav>{[["home","Home",Home],["library","Health library",BookOpen],["saved","Saved",HeartPulse],["chat","Ask Sakhi",MessageCircle]].map(([id,label,Icon])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><Icon size={19}/><span>{label}</span></button>)}</nav>
      </aside>
      <section className="sakhi-content">
        {tab==="home"&&<SakhiHome user={user} setTab={setTab}/>}
        {tab==="library"&&<Library setTab={setTab}/>}
        {tab==="saved"&&<SavedLibrary online={online}/>}
        {tab==="chat"&&<ChatPanel online={online}/>}
      </section>
    </div>
  </main>;
}

function SakhiHome({ user, setTab }) {
  const firstName=user.name?.trim().split(/\s+/)[0]||"";
  const greetingName=firstName?`${firstName[0].toLocaleUpperCase()}${firstName.slice(1).toLocaleLowerCase()}`:"there";
  return <>
    <div className="sakhi-heading"><div><small>YOUR HEALTH COMPANION</small><h1>Namaste, {greetingName}</h1><p>What would you like to learn about today?</p></div><div className="greeting-art"><HeartPulse size={30}/></div></div>
    <button className="ask-card" onClick={()=>setTab("chat")}><span><Sparkles size={20}/> Ask a health question</span><ChevronRight size={20}/></button>
    <div className="section-title"><div><small>EXPLORE</small><h2>Featured topics</h2></div><button onClick={()=>setTab("library")}>View all</button></div>
    <TopicGrid items={topics.slice(0,4)} setTab={setTab}/>
  </>;
}

function TopicGrid({ items }) {
  const navigate=useNavigate();
  return <div className="topic-grid">{items.map((topic)=>{const Icon=topic.icon;return <button className="topic-card" key={topic.id} onClick={()=>navigate(`/sakhi/topic/${topic.id}`)}><span className={`topic-art ${topic.color}`}><Icon size={26}/></span><span><b>{topic.title}</b><small>{topic.hindi}</small><p>{topic.summary}</p></span><ChevronRight className="topic-arrow" size={18}/></button>;})}</div>;
}

function Library({ setTab }) {
  const [query,setQuery]=useState("");
  const filtered=topics.filter(t=>`${t.title} ${t.hindi}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <div className="section-heading"><div><small>SIMPLE, RELIABLE GUIDANCE</small><h1>Health library</h1></div></div>
    <div className="search-box"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search health topics"/></div>
    <TopicGrid items={filtered} setTab={setTab}/>
  </>;
}

function SavedLibrary({ online }) {
  const [saved,setSaved]=useState([]);
  const [syncError,setSyncError]=useState("");
  useEffect(()=>{
    let active=true;
    const load=async()=>{
      try{
        const localIds=await getSavedTopics();
        if(active)setSaved(localIds);
        if(!online)return;
        await syncPending(API);
        const response=await api.get("/saved-content");
        const serverIds=response.data.map(item=>item.contentId);
        await Promise.all(serverIds.map(id=>setTopicSaved(id,true)));
        if(active)setSaved([...new Set([...localIds,...serverIds])]);
        if(active)setSyncError("");
      }catch(error){
        if(active)setSyncError(error.response?.data?.message||"Could not sync saved topics. Topics stored on this device are still available.");
      }
    };
    void load();
    return()=>{active=false;};
  },[online]);
  const items=topics.filter(t=>saved.includes(t.id));
  return <>
    <div className="section-heading"><div><small>AVAILABLE OFFLINE</small><h1>Saved for later</h1></div></div>
    {syncError&&<div className="form-error">{syncError}</div>}
    {items.length?<TopicGrid items={items}/>:<Empty text="No saved topics yet"/>}
  </>;
}

function TopicDetail({ user }) {
  const { id }=useParams();
  const navigate=useNavigate();
  const topic=topics.find(t=>t.id===id);
  const [saved,setSaved]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveMessage,setSaveMessage]=useState("");
  const [online,setOnline]=useState(navigator.onLine);
  useEffect(()=>{
    const handleOnline=()=>setOnline(true);
    const handleOffline=()=>setOnline(false);
    window.addEventListener("online",handleOnline);
    window.addEventListener("offline",handleOffline);
    return()=>{
      window.removeEventListener("online",handleOnline);
      window.removeEventListener("offline",handleOffline);
    };
  },[]);
  useEffect(()=>{
    let active=true;
    const load=async()=>{
      try{
        const localSaved=(await getSavedTopics()).includes(id);
        if(active)setSaved(localSaved);
        if(!navigator.onLine)return;
        await syncPending(API);
        const response=await api.get("/saved-content");
        if(active)setSaved(localSaved||response.data.some(item=>item.contentId===id));
      }catch(error){
        if(active)setSaveMessage(error.response?.data?.message||"Could not sync saved status. This device's saved copy is unchanged.");
      }
    };
    void load();
    return()=>{active=false;};
  },[id]);
  if(!topic)return <Navigate to="/sakhi" replace/>;
  const Icon=topic.icon;
  const toggleSaved=async()=>{
    const next=!saved;
    setSaved(next);
    setSaving(true);setSaveMessage("");
    const mutation=next
      ? {method:"POST",url:"/saved-content",body:{contentId:id}}
      : {method:"DELETE",url:`/saved-content/${id}`};
    try{
      await setTopicSaved(id,next);
      if(!navigator.onLine){
        await queueMutation(mutation);
        setSaveMessage(next?"Saved on this device. It will sync when you're online.":"Removed from this device. It will sync when you're online.");
        return;
      }
      try{
        if(next)await api.post("/saved-content",{contentId:id});
        else await api.delete(`/saved-content/${id}`);
        setSaveMessage(next?"Saved to your library.":"Removed from your saved topics.");
      }catch(error){
        if(!error.response){
          await queueMutation(mutation);
          setSaveMessage(next?"Saved on this device. It will sync when you're online.":"Removed from this device. It will sync when you're online.");
        }else{
          setSaved(!next);
          await setTopicSaved(id,!next);
          setSaveMessage(error.response.data?.message||"Could not update saved topics.");
        }
      }
    }catch(error){
      setSaved(!next);
      setSaveMessage(error.message||"Could not update saved topics on this device.");
    }finally{setSaving(false);}
  };
  return <main className="topic-page">
    <TopBar user={user}/>
    <div className="topic-detail">
      <button className="back-link" onClick={()=>navigate(-1)}><ArrowLeft size={17}/> Back</button>
      <div className={`topic-banner ${topic.color}`}><span><Icon size={34}/></span><div><small>HEALTH GUIDE</small><h1>{topic.title}</h1><p>{topic.hindi}</p></div></div>
      <div className="topic-actions"><button className={saved?"saved":""} onClick={toggleSaved} disabled={saving}><HeartPulse size={18}/>{saved?"Saved":"Save topic"}</button></div>
      {saveMessage&&<p className="save-message" role="status">{saveMessage}</p>}
      <div className="topic-copy">{topic.sections.map(([heading,text])=><section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}</div>
      <div className="safety-note"><ShieldCheck size={20}/><p><b>Care guidance only</b> For personal concerns, consult an ANM, doctor, or healthcare facility. Seek immediate medical attention for emergencies.</p></div>
      <section className="topic-chat-section">
        <ChatPanel key={id} online={online} topic={topic}/>
      </section>
    </div>
  </main>;
}

function getCloudErrorMessage(error) {
  const status = error?.customErrorData?.status;
  if (status === 401) {
    return "Firebase returned HTTP 401. Check that the Firebase API key belongs to this project and that local App Check debug mode is registered.";
  }
  if (status === 403) {
    return "Firebase returned HTTP 403. Check Firebase AI Logic API enablement, App Check setup, and API key restrictions.";
  }
  if (status) {
    return `Firebase cloud request failed with HTTP ${status}. Check Firebase AI Logic and model configuration.`;
  }
  switch (error?.code) {
    case "api-not-enabled":
      return "Firebase AI Logic is not enabled for this project. In Firebase Console, open AI Services → AI Logic and complete setup.";
    case "no-api-key":
      return "Firebase API key is missing. Check the client .env file and restart Vite.";
    case "no-project-id":
      return "Firebase project ID is missing. Check the client .env file and restart Vite.";
    case "fetch-error":
      return "Could not reach Firebase AI. Check internet access and firewall settings.";
    case "request-error":
    case "response-error":
      return `Google AI rejected the cloud request (${error.code}). Check the Gemini API provider setup and selected model in Firebase Console.`;
    default:
      return `Cloud AI failed${error?.code ? ` (${error.code})` : ""}. Check Firebase AI Logic setup and try again.`;
  }
}

function ChatPanel({ online, audience = "Sakhi", topic }) {
  const isAsha = audience === "ASHA";
  const welcome = topic
    ? `Namaste. Ask a follow-up question about ${topic.title}. I can explain the information on this page in simple Hindi or English.`
    : isAsha
    ? "Namaste. Ask about preparing for a visit, general maternal and child health education, nutrition, or referral steps. Please do not share patient names, phone numbers, or other identifying details."
    : "Namaste. Ask in Hindi or English about general health topics.";
  const starterQuestions = isAsha
    ? ["Visit se pehle kya prepare karun?","Kin symptoms par urgent referral chahiye?","Next follow-up kaise plan karun?"]
    : topic
    ? [`Explain ${topic.title} in simple words.`,`What are the key points in this guide?`,`When should I speak with a health worker?`]
    : ["Pregnancy me kaunse warning signs hain?","Healthy diet ke simple tips?","Newborn ki basic care kya hai?"];
  const [messages,setMessages]=useState([{role:"assistant",text:`${welcome} Firebase AI will try cloud first and can fall back to Gemini Nano when the SDK supports the fallback. Prepare Nano while online to enable local inference.`}]);
  const [prompt,setPrompt]=useState("");
  const [loading,setLoading]=useState(false);
  const [progress,setProgress]=useState(null);
  const [lastSource,setLastSource]=useState("");
  const [preparing,setPreparing]=useState(false);
  const [nanoReady,setNanoReady]=useState(false);
  const [notice,setNotice]=useState("");

  const prepareOfflineModel=async()=>{
    if(!online||preparing)return;
    setPreparing(true);setProgress(null);setNotice("");
    try{
      const localLanguageModel=globalThis.LanguageModel;
      if(!localLanguageModel)throw new Error("Gemini Nano is not supported by this browser.");
      const availability=await localLanguageModel.availability();
      if(availability==="unavailable")throw new Error("Gemini Nano is not available on this device.");
      await model.initializeDeviceModel(value=>setProgress(Math.round(value*100)));
      const ready=await localLanguageModel.availability();
      if(ready!=="available")throw new Error("Gemini Nano is not ready yet. Try again after the download completes.");
      setNanoReady(true);
      setNotice("Gemini Nano is ready. Offline questions will use the on-device model.");
    }catch(error){
      setNotice(error.message||"Could not prepare Gemini Nano on this device.");
    }finally{setPreparing(false);setProgress(null);}
  };

  const send=async(e)=>{
    e.preventDefault();if(!prompt.trim()||loading)return;
    const question=prompt.trim();setMessages(m=>[...m,{role:"user",text:question}]);setPrompt("");setLoading(true);
    setProgress(null);
    try{
      const topicContext=topic
        ? ` The user is reading the "${topic.title}" (${topic.hindi}) health guide. Use this guide as context: ${topic.sections.map(([heading,text])=>`${heading}: ${text}`).join(" ")}.`
        : "";
      const result=await model.generateContent(
        `You are AshaAssist, a ${isAsha ? "field support" : "health education"} assistant. Reply in the same language as the user, using simple Hindi or English. ${
          isAsha
            ? "Support ASHA workers with general health education, household-visit preparation, community follow-up, and referral guidance. Never ask for patient identifying information."
            : "Help explain general health topics in simple language."
        }${topicContext} Do not diagnose, prescribe medicines, or give dosages. For personal concerns recommend speaking with an ANM or doctor; for emergency warning signs recommend immediate medical care. User question: ${question}`
      );
      const source=result.response.inferenceSource;
      setLastSource(source);
      setMessages(m=>[...m,{role:"assistant",text:result.response.text(),source}]);
    }catch(error){
      const text=online
        ? getCloudErrorMessage(error)
        : "Offline AI isn't ready. Use a supported Chrome browser and tap “Prepare Nano” while online, then try again.";
      setMessages(m=>[...m,{role:"assistant",text}]);
    }finally{setLoading(false);setProgress(null);}
  };
  const stateText=preparing
    ? progress===null ? "Checking Gemini Nano…" : `Downloading Gemini Nano · ${progress}%`
    : loading
    ? "Firebase AI is selecting a backend…"
    : lastSource==="on_device" ? "Gemini Nano · on device"
    : lastSource==="in_cloud" ? "Cloud AI · internet"
    : online ? "Firebase AI · cloud first" : nanoReady ? "Firebase AI · Nano fallback ready" : "Firebase AI · prepare Nano for offline";
  return <div className={`chat-layout ${messages.length===1?"chat-layout-empty":""}`}>
    <div className="chat-heading">
      <div><small>{topic?"TOPIC QUESTIONS":isAsha?"ASHA FIELD SUPPORT":"HEALTH EDUCATION"}</small><h1>{topic?`Ask about ${topic.title}`:isAsha?"Field assistant":"Ask Sakhi"}</h1><p className="ai-status">{stateText}</p></div>
      <div className="chat-controls">
        {online&&<button className="prepare-ai-button" onClick={prepareOfflineModel} disabled={preparing||nanoReady}><Download size={15}/>{preparing?"Preparing…":nanoReady?"Nano ready":"Prepare Nano"}</button>}
        <span className={online?"status-online":"status-offline"}>{online?<Wifi size={14}/>:<WifiOff size={14}/>} {online?"Online":"Offline"}</span>
      </div>
    </div>
    {notice&&<p className={`ai-notice ${nanoReady?"ready":""}`}>{notice}</p>}
    <div className="chat-messages">{messages.map((m,i)=><div className={`message ${m.role}`} key={i}>
      <span>{m.role==="assistant"?<Leaf size={16}/>:<UserRound size={16}/>}</span>
      <div><p>{m.text}</p>{m.source&&<small className="inference-source">{m.source==="on_device"?"Gemini Nano · on device":"Cloud AI · internet"}</small>}</div>
    </div>)}
      {messages.length===1&&!loading&&<div className="quick-prompts"><small>Try asking</small><div className="quick-prompt-list">{starterQuestions.map(question=><button key={question} type="button" onClick={()=>setPrompt(question)}>{question}</button>)}</div></div>}
      {(loading||preparing)&&<div className="thinking-indicator">{preparing?(progress===null?"Checking Gemini Nano…":`Downloading on-device model: ${progress}%`):"Firebase AI is selecting a backend…"}</div>}
    </div>
    <form className="chat-form" onSubmit={send}>
      <input value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={isAsha?"Ask about visits, health guidance, referrals...":"Ask in Hindi or English..."}/>
      <button disabled={loading||!prompt.trim()} aria-label="Send question"><ArrowLeft size={18}/></button>
    </form>
  </div>;
}

function App() {
  const auth=useAuth();
  const homePath=auth.user?.role==="ASHA"?"/asha":"/sakhi";
  return <BrowserRouter><Routes>
    <Route path="/" element={auth.user?<Navigate to={homePath} replace/>:<Landing/>}/>
    <Route path="/auth/asha" element={auth.user?<Navigate to={homePath} replace/>:<AuthPage role="asha" onLogin={auth.login}/>}/>
    <Route path="/auth/sakhi" element={auth.user?<Navigate to={homePath} replace/>:<AuthPage role="sakhi" onLogin={auth.login}/>}/>
    <Route path="/asha" element={<Protected user={auth.user} role="ASHA"><AshaDashboard user={auth.user} logout={auth.logout}/></Protected>}/>
    <Route path="/sakhi" element={<Protected user={auth.user} role="Sakhi"><SakhiDashboard user={auth.user} logout={auth.logout}/></Protected>}/>
    <Route path="/sakhi/topic/:id" element={<Protected user={auth.user} role="Sakhi"><TopicDetail user={auth.user}/></Protected>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></BrowserRouter>;
}

export default App;

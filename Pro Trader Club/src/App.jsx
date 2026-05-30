import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, TrendingUp, Plus, CheckCircle2, ShieldCheck, Phone, Video, Check, CheckCheck, 
  Zap, Lock, Unlock, Mic, Image, FileText, Play, Pause, Sparkles, CreditCard, 
  Download, CheckSquare, MoreVertical, Search, ArrowLeft, Camera, LayoutGrid,
  Users, BarChart3, Clock, AlertTriangle, LogOut, Settings, Smile, Paperclip, ChevronUp,
  MapPin, User, Headphones, File, Trash2, X, DownloadCloud, Award, RefreshCcw
} from 'lucide-react';
import { db } from './firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp 
} from 'firebase/firestore';

const INITIAL_MESSAGES = [
  {
    id: 1,
    type: 'TEXT',
    text: "Welcome to Pro Trader Club! You will receive high-accuracy technical setups, index options, and intraday stock tips here. Keep notifications active. 🚀📈",
    timestamp: "09:05 AM",
    sender: "Admin"
  },
  {
    id: 2,
    type: 'TIP',
    symbol: "NIFTY",
    optionType: "CE",
    strike: "23500",
    entry: "140 - 145",
    sl: "110",
    targets: ["175", "210"],
    status: 'ACTIVE',
    isPremium: false,
    timestamp: "09:15 AM",
    sender: "Admin"
  }
];

export default function App() {
  const [viewMode, setViewMode] = useState('CLIENT_LOGIN'); 
  const [isLoading, setIsLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [pinInput, setPinInput] = useState("");
  const [adminTab, setAdminTab] = useState('TEXT'); 
  const [showWhatsAppMenu, setShowWhatsAppMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [allClients, setAllClients] = useState([]);
  const [currentClientId, setCurrentClientId] = useState(null);
  const [loginForm, setLoginForm] = useState({ name: '', phone: '', capital: 'Under 1 Lakh' });
  const [textInput, setTextInput] = useState("");
  const [tipForm, setTipForm] = useState({ symbol: 'NIFTY', strike: '', optionType: 'CE', entry: '', sl: '', t1: '', t2: '', isPremium: false });
  const [formConfig, setFormConfig] = useState({ title: 'KYC Verification', fields: [{ id: '1', label: 'Full Name', placeholder: 'Legal name' }] });

  const chatEndRef = useRef(null);
  const hasInitializedRef = useRef(false);

  // Check Local Session on Mount (Always ask for login details on reload)
  useEffect(() => {
    setIsLoading(false);
    // Temporary one-time cleanup of all current client manager data from Firestore
    const clearExistingClients = async () => {
      const { getDocs, collection, deleteDoc, doc } = await import('firebase/firestore');
      const querySnapshot = await getDocs(collection(db, "clients"));
      querySnapshot.forEach(async (document) => {
        await deleteDoc(doc(db, "clients", document.id));
      });
    };
    clearExistingClients();
  }, []);

  // Sync Messages from Firestore in Real-time
  useEffect(() => {
    const q = query(collection(db, "messages"), orderBy("createdAt", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = [];
      const now = Date.now();
      const twentyFourHours = 24 * 60 * 60 * 1000;

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        let shouldKeep = true;

        if (data.createdAt) {
          const msgTime = typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : (data.createdAt.seconds ? data.createdAt.seconds * 1000 : new Date(data.createdAt).getTime());

          if (now - msgTime > twentyFourHours) {
            shouldKeep = false;
            // Delete expired admin message from Firestore
            deleteDoc(doc(db, "messages", docSnap.id)).catch(err => console.error("Error deleting old message:", err));
          }
        }

        if (shouldKeep) {
          msgs.push({ id: docSnap.id, ...data });
        }
      });
      
      if (msgs.length === 0 && !hasInitializedRef.current) {
        hasInitializedRef.current = true;
        // If firestore messages are empty initially, write default mock messages
        INITIAL_MESSAGES.forEach(async (m) => {
          await setDoc(doc(db, "messages", String(m.id)), {
            ...m,
            createdAt: serverTimestamp()
          });
        });
      } else {
        hasInitializedRef.current = true;
        setMessages(msgs);
      }
    });
    return unsubscribe;
  }, []);

  // Sync Clients from Firestore in Real-time (Seeding disabled to keep database clean)
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "clients"), (snapshot) => {
      const clients = [];
      snapshot.forEach((doc) => {
        clients.push({ id: doc.id, ...doc.data() });
      });

      // Sort clients by joinDate descending so newest show first
      clients.sort((a, b) => b.joinDate - a.joinDate);
      setAllClients(clients);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, viewMode]);

  const showToast = (text) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const addMessage = async (newMsg) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const sanitizedMsg = {};
    Object.keys(newMsg).forEach(key => {
      if (newMsg[key] !== undefined) {
        sanitizedMsg[key] = newMsg[key];
      }
    });
    await addDoc(collection(db, "messages"), {
      ...sanitizedMsg,
      timestamp: timeStr,
      createdAt: serverTimestamp()
    });
  };

  const updateSignalStatus = async (msgId, newStatus) => {
    await updateDoc(doc(db, "messages", msgId), {
      status: newStatus
    });
    showToast("Signal status updated.");
  };

  const getRemainingTime = (joinDate, plan) => {
    if (plan === 'PREMIUM') return "LIFETIME";
    const fortyEightHours = 172800000;
    const diff = (joinDate + fortyEightHours) - Date.now();
    if (diff <= 0) return "EXPIRED";
    
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${h}h ${m}m left`;
  };

  const checkIsExpired = (clientId) => {
    const client = allClients.find(c => c.id === clientId);
    if (!client || client.plan === 'PREMIUM') return false;
    const fortyEightHours = 172800000;
    return (client.joinDate + fortyEightHours) < Date.now();
  };

  const handleClientLogin = async (e) => {
    e.preventDefault();
    const newId = String(Date.now());
    const newUser = { id: newId, ...loginForm, joinDate: Date.now(), plan: 'FREE' };
    
    await setDoc(doc(db, "clients", newId), newUser);
    localStorage.setItem("proTraderClientId", newId);
    
    setCurrentClientId(newId);
    setViewMode('CLIENT');
    showToast("✅ Welcome! Your 48-hour trial has started.");
  };

  const downloadClientList = () => {
    const headers = "ID,Name,Phone,Capital,Joined,Plan\n";
    const csvContent = allClients.map(c => 
      `${c.id},${c.name},${c.phone},${c.capital},${new Date(c.joinDate).toLocaleDateString()},${c.plan}`
    ).join("\n");
    
    const blob = new Blob([headers + csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ProTrader_Clients_${Date.now()}.csv`;
    a.click();
    showToast("📂 Client database downloaded.");
  };

  const updateClientStatus = async (id, newPlan) => {
    await updateDoc(doc(db, "clients", id), {
      plan: newPlan,
      joinDate: Date.now()
    });
    showToast(`Status updated for client.`);
  };

  const resetTrial = async (id) => {
    await updateDoc(doc(db, "clients", id), {
      joinDate: Date.now(),
      plan: 'FREE'
    });
    showToast("Trial reset to 48 hours.");
  };

  const clearAllClients = async () => {
    if (window.confirm("Are you sure you want to delete ALL clients? This cannot be undone.")) {
      const { getDocs, collection } = await import('firebase/firestore');
      const querySnapshot = await getDocs(collection(db, "clients"));
      querySnapshot.forEach(async (document) => {
        await deleteDoc(doc(db, "clients", document.id));
      });
      showToast("All client data deleted.");
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen w-screen bg-[#0b141a] flex flex-col items-center justify-center">
        <TrendingUp size={48} className="text-[#00a884] animate-pulse" />
        <h2 className="text-white mt-4 font-bold tracking-widest uppercase">Pro Trader Club</h2>
      </div>
    );
  }

  if (viewMode === 'CLIENT_LOGIN') {
    return (
      <div 
        style={{
          backgroundImage: "url('/login-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
        className="h-screen w-screen flex flex-col items-center justify-center p-6 text-center"
      >
        <div className="mb-8 flex flex-col items-center gap-2">
           <div className="w-16 h-16 bg-[#128c7e] rounded-full flex items-center justify-center shadow-xl border border-white/10">
              <TrendingUp size={32} className="text-white" />
           </div>
           <h1 className="text-white font-black text-xl uppercase tracking-widest">Join Broadcast</h1>
           <p className="text-[#00a884] text-xs font-bold">New User? Claim 48-Hours Access</p>
        </div>
        <form onSubmit={handleClientLogin} className="w-full max-w-sm bg-[#1c2d35] p-8 rounded-3xl shadow-2xl space-y-5 animate-in slide-in-from-bottom-5">
           <div className="space-y-4 text-left">
              <div>
                 <label className="text-[10px] font-black text-[#00a884] uppercase tracking-wide">Full Name</label>
                 <input required type="text" className="w-full bg-[#0b141a] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:ring-1 focus:ring-[#00a884]" value={loginForm.name} onChange={(e) => setLoginForm({...loginForm, name: e.target.value})} placeholder="e.g. Rahul Sharma" />
              </div>
              <div>
                 <label className="text-[10px] font-black text-[#00a884] uppercase tracking-wide">WhatsApp Number</label>
                 <input required type="tel" className="w-full bg-[#0b141a] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:ring-1 focus:ring-[#00a884]" value={loginForm.phone} onChange={(e) => setLoginForm({...loginForm, phone: e.target.value})} placeholder="+91 99999 XXXXX" />
              </div>
              <div>
                 <label className="text-[10px] font-black text-[#00a884] uppercase tracking-wide">Capital Size</label>
                 <select className="w-full bg-[#0b141a] border border-white/10 rounded-xl px-4 py-3 text-sm text-white appearance-none" value={loginForm.capital} onChange={(e) => setLoginForm({...loginForm, capital: e.target.value})}>
                    <option>Under 1 Lakh</option><option>1-5 Lakhs</option><option>Above 5 Lakhs</option>
                 </select>
              </div>
           </div>
           <button type="submit" className="w-full bg-[#00a884] text-[#0b141a] font-black py-4 rounded-2xl uppercase tracking-widest text-xs shadow-lg active:scale-95 transition">Start Free Trial</button>
        </form>
        <div onClick={() => setViewMode('ADMIN_LOGIN')} className="mt-8 text-[10px] text-slate-600 font-bold uppercase cursor-pointer">Admin Access</div>
      </div>
    );
  }

  if (viewMode === 'ADMIN_LOGIN') {
    return (
      <div 
        style={{
          backgroundImage: "url('/login-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
        className="h-screen w-screen flex items-center justify-center p-6"
      >
        <div className="w-full max-w-sm bg-[#1c2d35] p-8 rounded-3xl shadow-2xl border border-white/5 text-center">
          <ShieldCheck size={48} className="text-[#00a884] mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-6">Enter Admin PIN</h2>
          <input type="password" placeholder="••••" maxLength={4} autoFocus className="w-full bg-[#0b141a] border border-white/10 rounded-2xl py-4 text-center text-3xl tracking-[0.5em] text-white" value={pinInput} onChange={(e) => { setPinInput(e.target.value); if (e.target.value === "2345") { setViewMode('ADMIN'); setPinInput(""); } }} />
          <button onClick={() => setViewMode('CLIENT')} className="mt-6 text-[#8696a0] text-xs font-bold uppercase">Back</button>
        </div>
      </div>
    );
  }

  const userExpired = checkIsExpired(currentClientId);
  const currentClient = allClients.find(c => c.id === currentClientId);

  return (
    <div className="h-screen w-screen bg-[#0b141a] flex flex-col overflow-hidden font-sans relative">
      
      {toastMessage && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#005c4b] text-white font-bold text-xs px-5 py-3 rounded-full shadow-2xl z-50 border border-[#00a884]/40">
          {toastMessage}
        </div>
      )}

      <div className="bg-[#202c33] h-16 flex items-center px-3 gap-3 shadow-md z-30">
        <div className="w-10 h-10 rounded-full bg-[#128c7e] flex items-center justify-center border border-white/10 shadow-lg">
          <TrendingUp size={20} className="text-white" />
        </div>
        <div className="flex-1 text-left">
           <div className="flex items-center gap-1">
              <h1 className="text-[#e9edef] font-bold text-base">Pro Trader Club</h1>
              <CheckCircle2 size={14} className="text-[#00a884] fill-[#00a884]" />
           </div>
           {currentClient && (
             <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-tighter">
                {currentClient.plan === 'PREMIUM' ? (
                  <span className="text-amber-400 animate-pulse">👑 Premium Active</span>
                ) : userExpired ? (
                  <span className="text-rose-500">🔴 Access Terminated</span>
                ) : (
                  <span 
                    style={{ backgroundColor: 'rgba(22, 199, 132, 0.18)', color: '#16c784' }}
                    className="px-2 py-0.5 rounded"
                  >
                    ⏳ Trial: {getRemainingTime(currentClient.joinDate, 'FREE')}
                  </span>
                )}
             </div>
           )}
        </div>
        <div className="flex items-center gap-5 text-[#aebac1]">
          <Search size={20} className="cursor-pointer" />
          <div className="relative">
             <MoreVertical size={20} onClick={() => setShowWhatsAppMenu(!showWhatsAppMenu)} className="cursor-pointer" />
             {showWhatsAppMenu && (
               <div className="absolute right-0 top-10 bg-[#233138] py-2 w-48 rounded-lg shadow-2xl z-50 text-left border border-white/5">
                  <button onClick={() => { setViewMode('ADMIN_LOGIN'); setShowWhatsAppMenu(false); }} className="w-full text-left px-4 py-3 text-xs text-[#00a884] font-black border-t border-white/5 flex items-center justify-between">
                    <span>Verify Server Node</span><ShieldCheck size={14}/>
                  </button>
                  <button onClick={() => { setViewMode('CLIENT_LOGIN'); setCurrentClientId(null); localStorage.removeItem("proTraderClientId"); setShowWhatsAppMenu(false); }} className="w-full text-left px-4 py-3 text-xs text-red-500 font-black border-t border-white/5 flex items-center justify-between">
                    <span>Logout</span><LogOut size={14}/>
                  </button>
               </div>
             )}
          </div>
        </div>
      </div>

      <div 
        style={{
          backgroundImage: "linear-gradient(rgba(11, 20, 26, 0.75), rgba(11, 20, 26, 0.85)), url('/chat-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
          backgroundRepeat: 'no-repeat',
        }}
        className={`flex-1 overflow-y-auto p-4 space-y-4 relative transition-all duration-300 ${
          userExpired && currentClient?.plan === 'FREE' ? 'blur-md pointer-events-none opacity-40' : ''
        }`}
      >
        <div className="mx-auto bg-[#182229] py-1 px-4 rounded text-[9px] text-[#8696a0] font-black uppercase w-fit relative z-10 border border-white/5 mb-4">TODAY</div>

        {messages.map((msg) => (
          <div key={msg.id} className="flex flex-col relative z-10 animate-in fade-in slide-in-from-bottom-2">
            
            {msg.type === 'TEXT' && (
              <div 
                style={{ backgroundColor: 'rgba(22, 199, 132, 0.18)' }}
                className="max-w-[85%] self-end rounded-l-xl rounded-tr-xl p-2.5 shadow-lg mb-1 border border-[#16c784]/20"
              >
                <p className="text-[13px] text-[#e9edef] text-left leading-relaxed">{msg.text}</p>
                <div className="flex items-center justify-end gap-1 mt-1 text-[9px] text-white/50">
                  <span>{msg.timestamp}</span><CheckCheck size={12} className="text-[#53bdeb]" />
                </div>
              </div>
            )}

            {msg.type === 'TIP' && (
              <div className="max-w-[90%] md:max-w-[320px] bg-[#202c33] self-end rounded-l-xl rounded-tr-xl p-1 shadow-xl border border-white/5 mb-1 relative overflow-hidden text-left">
                {msg.isPremium && (!currentClient || currentClient.plan === 'FREE') && (
                  <div className="absolute inset-0 z-20 bg-[#111b21]/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
                     <Lock size={18} className="text-amber-500 mb-2" />
                     <h4 className="text-[11px] font-black text-white uppercase">Premium Signal Hidden</h4>
                     <button onClick={() => updateClientStatus(currentClientId, 'PREMIUM')} className="bg-amber-500 text-black text-[9px] font-black px-4 py-2 mt-3 rounded-lg uppercase shadow-lg">Pay ₹4,999</button>
                  </div>
                )}
                <div className={`p-3 rounded-lg ${msg.optionType === 'CE' ? 'bg-[#00a884]/20' : 'bg-rose-500/20'} mb-2`}>
                   <div className="flex justify-between items-center text-white">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-black ${msg.optionType === 'CE' ? 'bg-[#00a884] text-[#0b141a]' : 'bg-rose-500 text-white'}`}>BUY</span>
                        <span className="font-bold text-sm tracking-wide">{msg.symbol} {msg.strike} {msg.optionType}</span>
                      </div>
                      {msg.status && (
                        <span 
                          style={{
                            backgroundColor: msg.status === 'ACTIVE' ? 'rgba(22, 199, 132, 0.18)' : msg.status === 'DONE' ? 'rgba(0, 168, 132, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                            color: msg.status === 'ACTIVE' ? '#16c784' : msg.status === 'DONE' ? '#00a884' : '#f87171'
                          }}
                          className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider"
                        >
                          {msg.status === 'ACTIVE' ? 'Active' : msg.status === 'DONE' ? 'Target Hit ✅' : 'SL Hit ✖'}
                        </span>
                      )}
                   </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] px-2 mb-2">
                   <div className="bg-[#111b21] p-2 rounded-lg border border-white/5">
                      <span className="text-slate-500 block uppercase font-bold text-[8px]">Entry</span>
                      <span className="text-white font-bold text-xs">₹ {msg.entry}</span>
                   </div>
                   <div className="bg-[#111b21] p-2 rounded-lg border border-white/5">
                      <span className="text-rose-500 block uppercase font-bold text-[8px]">Stoploss</span>
                      <span className="text-rose-400 font-bold text-xs">₹ {msg.sl}</span>
                   </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] px-2 mb-2 text-left">
                   <div className="bg-[#111b21]/40 p-2 rounded-lg border border-emerald-500/10">
                      <span className="text-[#00a884] block uppercase font-bold text-[8px]">Target 1</span>
                      <span className="text-white font-bold text-xs">₹ {msg.targets[0]}</span>
                   </div>
                   <div className="bg-[#111b21]/40 p-2 rounded-lg border border-emerald-500/10">
                      <span className="text-[#00a884] block uppercase font-bold text-[8px]">Target 2</span>
                      <span className="text-white font-bold text-xs">₹ {msg.targets[1]}</span>
                   </div>
                </div>
                <div className="flex justify-end gap-1 px-2 pb-1 text-[9px] text-white/50">
                  <span>{msg.timestamp}</span><CheckCheck size={12} className="text-[#53bdeb]" />
                </div>
              </div>
            )}
            
            {msg.type === 'PERFORMANCE' && (
              <div className="max-w-[85%] bg-gradient-to-br from-[#182a30] to-[#1c2d35] self-end rounded-2xl p-4 shadow-2xl border-2 border-amber-500/30 mb-1 relative overflow-hidden animate-in zoom-in-95 text-left">
                 <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-amber-500/20 border border-amber-500/30 rounded-xl flex items-center justify-center text-amber-400">
                      <Award size={24} className="animate-bounce" />
                    </div>
                    <div>
                       <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider">Weekly Performance</h4>
                       <p className="text-[9px] text-[#00a884] font-bold uppercase">🏆 Verified Accuracy</p>
                    </div>
                 </div>
                 <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="bg-[#111b21] p-2 rounded-xl text-center">
                       <p className="text-[8px] text-slate-500 font-bold uppercase">Tips</p>
                       <p className="text-sm font-black text-white">{msg.totalTrades}</p>
                    </div>
                    <div className="bg-[#111b21] p-2 rounded-xl text-center">
                       <p className="text-[8px] text-emerald-500 font-bold uppercase">Hit</p>
                       <p className="text-sm font-black text-[#00a884]">{msg.accuracy}</p>
                    </div>
                    <div className="bg-[#111b21] p-2 rounded-xl text-center">
                       <p className="text-[8px] text-amber-500 font-bold uppercase">Profit</p>
                       <p className="text-sm font-black text-amber-400">{msg.profit}</p>
                    </div>
                 </div>
                 <div className="flex justify-end gap-1 mt-3 text-[9px] text-white/50">
                   <span>{msg.timestamp}</span><CheckCheck size={12} className="text-[#53bdeb]" />
                 </div>
              </div>
            )}
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      {userExpired && currentClient.plan === 'FREE' && (
        <div className="absolute inset-0 bg-black/60 z-40 flex items-center justify-center p-4 animate-in fade-in">
           <div className="bg-[#1c2d35] border-2 border-rose-500/40 rounded-3xl p-6 w-full max-w-sm text-center shadow-2xl space-y-5">
              <div className="w-14 h-14 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto">
                <Lock size={28} className="text-rose-500 animate-pulse" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Trial Access Expired!</h3>
                <p className="text-xs text-slate-400 mt-1">Upgrade to Premium for ₹4,999/month to continue receiving live option setups.</p>
              </div>
              <button onClick={() => updateClientStatus(currentClientId, 'PREMIUM')} className="w-full py-4 bg-[#00a884] text-[#0b141a] font-black rounded-xl uppercase text-xs shadow-lg">Pay ₹4,999 & Activate Now</button>
           </div>
        </div>
      )}

      {viewMode === 'ADMIN' ? (
        <div className="bg-[#202c33] border-t border-black/30 p-2 relative z-40">
           <div className="flex gap-1 bg-[#111b21] p-1 rounded-xl mb-2 overflow-x-auto no-scrollbar">
              {[
                {id: 'TEXT', icon: <Paperclip size={14}/>, label: 'Message'},
                {id: 'TIP', icon: <Zap size={14}/>, label: 'Alerts'},
                {id: 'CLIENTS', icon: <Users size={14}/>, label: 'Client Manager'},
                {id: 'MODIFY', icon: <LayoutGrid size={14}/>, label: 'Signals'},
              ].map(btn => (
                <button 
                  key={btn.id} onClick={() => setAdminTab(btn.id)}
                  className={`flex-shrink-0 px-4 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-1.5 ${
                    adminTab === btn.id ? 'bg-[#00a884] text-[#0b141a]' : 'text-[#8696a0]'
                  }`}
                >
                  {btn.icon} {btn.label}
                </button>
              ))}
              <button onClick={() => setViewMode('CLIENT')} className="px-3 text-rose-500 ml-auto"><LogOut size={16}/></button>
           </div>

           {adminTab === 'TEXT' && (
             <div className="flex items-end gap-2 px-1">
                <div className="flex-1 bg-[#2a3942] rounded-2xl flex items-center px-4 py-1 gap-3">
                   <textarea placeholder="Type message..." rows={1} value={textInput} onChange={(e) => setTextInput(e.target.value)} className="bg-transparent border-none focus:ring-0 text-white text-sm flex-1 py-3 resize-none focus:outline-none" />
                </div>
                <button onClick={() => { if(!textInput.trim()) return; addMessage({ type: 'TEXT', text: textInput }); setTextInput(""); }} className="w-12 h-12 bg-[#00a884] rounded-full flex items-center justify-center text-[#0b141a] shadow-lg"><Send size={24} fill="currentColor" /></button>
             </div>
           )}

           {adminTab === 'TIP' && (
              <div className="bg-[#111b21] p-3 rounded-2xl grid grid-cols-2 gap-3 max-h-64 overflow-y-auto text-left animate-in slide-in-from-bottom-2">
                 <div className="col-span-2 space-y-1">
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                       {['NIFTY', 'BANKNIFTY', 'SENSEX', 'ZERO TO HERO'].map((cat) => (
                          <button key={cat} onClick={() => setTipForm({...tipForm, symbol: cat})} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase flex-shrink-0 ${tipForm.symbol === cat ? 'bg-[#00a884] text-[#0b141a]' : 'bg-[#202c33] text-white/60'}`}>{cat}</button>
                       ))}
                    </div>
                 </div>
                 <input type="text" placeholder="Strike" className="col-span-2 bg-[#202c33] rounded-lg text-xs p-2.5 text-white" value={tipForm.strike} onChange={(e) => setTipForm({...tipForm, strike: e.target.value})} />
                 <input type="text" placeholder="Entry" className="bg-[#202c33] rounded-lg text-xs p-2.5 text-white" onChange={(e) => setTipForm({...tipForm, entry: e.target.value})} />
                 <input type="text" placeholder="T1" className="bg-[#202c33] rounded-lg text-xs p-2.5 text-white" onChange={(e) => setTipForm({...tipForm, t1: e.target.value})} />
                 <button onClick={() => { addMessage({ type: 'TIP', ...tipForm, targets: [tipForm.t1, tipForm.t2], status: 'ACTIVE' }); setAdminTab('TEXT'); }} className="col-span-2 bg-[#00a884] py-3 rounded-xl text-[#0b141a] font-black text-xs uppercase">Send Trade</button>
                 <button onClick={() => addMessage({ type: 'PERFORMANCE', totalTrades: 42, accuracy: '95%', profit: '₹1.8L+', jackpots: 8 })} className="col-span-2 bg-[#1c2d35] py-2 rounded-xl text-[#00a884] font-black text-[10px] uppercase border border-[#00a884]/30">Send Weekly Performance</button>
              </div>
           )}

           {adminTab === 'CLIENTS' && (
              <div className="bg-[#111b21] p-3 rounded-2xl max-h-64 overflow-y-auto space-y-3 text-left">
                 <div className="flex justify-between items-center border-b border-white/5 pb-2">
                    <h3 className="text-[10px] font-black text-[#00a884] uppercase">Live Client Monitor</h3>
                    <div className="flex gap-2">
                        <button onClick={downloadClientList} className="flex items-center gap-1 bg-amber-500/10 text-amber-500 border border-amber-500/30 px-3 py-1 rounded text-[9px] font-black uppercase"><DownloadCloud size={10}/> Export</button>
                        <button onClick={clearAllClients} className="flex items-center gap-1 bg-rose-500/10 text-rose-500 border border-rose-500/30 px-3 py-1 rounded text-[9px] font-black uppercase"><Trash2 size={10}/> Clear All</button>
                    </div>
                 </div>
                 <div className="space-y-2">
                    {allClients.map((c) => (
                       <div key={c.id} className="bg-[#202c33] p-3 rounded-xl border border-white/5">
                          <div className="flex justify-between items-start mb-2">
                             <div>
                                <h4 className="text-xs font-bold text-white">{c.name} ({c.phone})</h4>
                                <p className="text-[9px] text-[#00a884] font-black uppercase">{c.capital} Capital</p>
                             </div>
                             <span 
                                style={{
                                  backgroundColor: c.plan === 'PREMIUM' ? '#f59e0b' : getRemainingTime(c.joinDate, 'FREE') === 'EXPIRED' ? '#ef4444' : 'rgba(22, 199, 132, 0.18)',
                                  color: c.plan === 'PREMIUM' ? '#000000' : getRemainingTime(c.joinDate, 'FREE') === 'EXPIRED' ? '#ffffff' : '#16c784'
                                }}
                                className="px-2 py-0.5 rounded text-[8px] font-black uppercase"
                             >
                                {getRemainingTime(c.joinDate, c.plan)}
                             </span>
                          </div>
                          <div className="flex gap-2">
                             <button onClick={() => resetTrial(c.id)} className="flex-1 bg-white/5 hover:bg-white/10 text-[9px] font-bold text-slate-400 py-1.5 rounded flex items-center justify-center gap-1"><RefreshCcw size={10}/> Reset Trial</button>
                             <button onClick={() => updateClientStatus(c.id, 'PREMIUM')} className="flex-1 bg-[#00a884]/20 hover:bg-[#00a884]/30 text-[9px] font-bold text-[#00a884] py-1.5 rounded flex items-center justify-center gap-1 border border-[#00a884]/30"><Zap size={10}/> Convert Premium</button>
                          </div>
                       </div>
                    ))}
                 </div>
              </div>
           )}

           {adminTab === 'MODIFY' && (
              <div className="bg-[#111b21] p-3 rounded-2xl max-h-48 overflow-y-auto space-y-2 text-left border border-white/5">
                 {messages.filter(m => m.type === 'TIP' && m.status === 'ACTIVE').map(m => (
                    <div key={m.id} className="bg-[#202c33] p-2 rounded-xl flex items-center justify-between">
                       <span className="text-[10px] font-bold text-white">{m.symbol} {m.strike}</span>
                       <div className="flex gap-1.5">
                          <button onClick={() => updateSignalStatus(m.id, 'DONE')} className="bg-[#00a884] px-3 py-1 rounded text-[8px] font-black text-black uppercase">Win ✅</button>
                          <button onClick={() => updateSignalStatus(m.id, 'SL_HIT')} className="bg-rose-500 px-3 py-1 rounded text-[8px] font-black text-white uppercase">SL ✖</button>
                       </div>
                    </div>
                 ))}
              </div>
           )}
        </div>
      ) : (
        <div className="bg-[#202c33] p-4 text-center border-t border-black/20 z-20 flex flex-col items-center gap-3">
           <div className="flex items-center gap-3 w-full max-w-lg">
              <div className="flex-1 bg-[#111b21] border border-amber-500/20 rounded-2xl p-3 flex items-center gap-3 shadow-lg group cursor-pointer" onClick={() => updateClientStatus(currentClientId, 'PREMIUM')}>
                 <div className="w-8 h-8 bg-amber-500/10 rounded-full flex items-center justify-center text-amber-500"><CreditCard size={18} /></div>
                 <div className="flex-1 text-left">
                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">Direct Pay & Activate</p>
                    <p className="text-[9px] text-slate-400">Instant Life-Time access @ ₹4,999</p>
                 </div>
                 <ChevronUp size={16} className="text-slate-500" />
              </div>
              <button className={`h-14 w-14 rounded-2xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition shadow-lg ${currentClient?.plan === 'PREMIUM' ? 'bg-[#00a884] text-black' : 'bg-amber-500 text-black'}`}>
                 <Zap size={20} fill="currentColor" /><span className="text-[8px] font-black uppercase">Join</span>
              </button>
           </div>
        </div>
      )}

      {}
      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-in-from-bottom { from { transform: translateY(15px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .animate-in { animation: 0.3s ease-out both; }
        .fade-in { animation-name: fade-in; }
        .slide-in-from-bottom-2 { animation-name: slide-in-from-bottom; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}

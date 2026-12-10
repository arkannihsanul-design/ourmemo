import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Delete,
  Heart,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

// ============================================================================
// 1. GOOGLE FONTS & GLOBAL STYLES INJECTION
// ============================================================================
function useEditorialStyles() {
  useEffect(() => {
    const fontId = 'kiran-keepsake-google-fonts';
    if (!document.getElementById(fontId)) {
      const link = document.createElement('link');
      link.id = fontId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }

    const styleId = 'kiran-keepsake-custom-styles';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        .font-display { font-family: 'Cormorant Garamond', Georgia, serif; }
        .font-hand { font-family: 'Caveat', cursive; }
        .font-body { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
        @keyframes petalDrift {
          0% { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 0; }
          15% { opacity: 0.45; }
          85% { opacity: 0.35; }
          100% { transform: translate3d(24px, 105vh, 0) rotate(220deg); opacity: 0; }
        }
        .petal-float {
          animation-name: petalDrift;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform, opacity;
        }
        @keyframes pageTurnNext {
          0% { opacity: 0; transform: translate3d(18px, 0, 0) scale(0.992); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes pageTurnPrev {
          0% { opacity: 0; transform: translate3d(-18px, 0, 0) scale(0.992); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes staggerRevealUp {
          0% { opacity: 0; transform: translate3d(0, 10px, 0); }
          100% { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .chapter-page-next {
          animation: pageTurnNext 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .chapter-page-prev {
          animation: pageTurnPrev 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .stagger-item {
          opacity: 0;
          animation: staggerRevealUp 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `;
      document.head.appendChild(style);
    }
  }, []);
}

// ============================================================================
// 2. SAFE STORAGE & SUPABASE CLIENT (ZERO CRASHES ON MISSING ENV OR IFRAME)
// ============================================================================
const STORAGE_KEYS = {
  ADMIN_AUTH: 'kiran_keepsake_admin_auth_v1',
  SETTINGS: 'kiran_keepsake_settings_v1',
  PHOTOS: 'kiran_keepsake_photos_v1',
  HIGHLIGHTS: 'kiran_keepsake_highlights_v1',
  SUPABASE_CFG: 'kiran_keepsake_supabase_cfg_v1',
};

const safeStorage = {
  get(key, fallback = null) {
    try {
      const val = window.localStorage.getItem(key);
      if (val !== null) return val;
    } catch (_) {}
    try {
      if (window.name && window.name.startsWith('{')) {
        const parsed = JSON.parse(window.name);
        if (parsed && Object.prototype.hasOwnProperty.call(parsed, key)) {
          return parsed[key];
        }
      }
    } catch (_) {}
    return fallback;
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {}
    try {
      let existing = {};
      if (window.name && window.name.startsWith('{')) {
        existing = JSON.parse(window.name) || {};
      }
      existing[key] = value;
      window.name = JSON.stringify(existing);
    } catch (_) {}
  },
  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_) {}
    try {
      if (window.name && window.name.startsWith('{')) {
        const existing = JSON.parse(window.name) || {};
        delete existing[key];
        window.name = JSON.stringify(existing);
      }
    } catch (_) {}
  },
};

function readEnvVar(name) {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[name]) {
      return String(import.meta.env[name]);
    }
  } catch (_) {}
  try {
    if (typeof window !== 'undefined' && window.__ENV__ && window.__ENV__[name]) {
      return String(window.__ENV__[name]);
    }
  } catch (_) {}
  try {
    if (typeof process !== 'undefined' && process.env && process.env[name]) {
      return String(process.env[name]);
    }
  } catch (_) {}
  return '';
}

const DEFAULT_SUPABASE_URL = 'https://kkgoryejwepkhcbapvdu.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable__9_c8BUw0CqtNvi_fIp4yw_O4L75Nlf';

function getSupabaseCredentials() {
  let saved = { url: '', anonKey: '' };
  try {
    const raw = safeStorage.get(STORAGE_KEYS.SUPABASE_CFG, '');
    if (raw) saved = JSON.parse(raw) || saved;
  } catch (_) {}

  const url = (
    saved.url ||
    readEnvVar('VITE_SUPABASE_URL') ||
    readEnvVar('NEXT_PUBLIC_SUPABASE_URL') ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    saved.anonKey ||
    readEnvVar('VITE_SUPABASE_ANON_KEY') ||
    readEnvVar('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
    DEFAULT_SUPABASE_KEY
  ).trim();
  return { url, anonKey, isConfigured: Boolean(url && anonKey) };
}

function createSafeSupabaseClient() {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return null;

  const isJwtKey = anonKey.startsWith('eyJ');
  const baseHeaders = isJwtKey
    ? {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      }
    : {
        apikey: anonKey,
      };

  const readErrorDetail = async (res) => {
    try {
      const text = await res.text();
      if (!text) return `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text);
        return parsed.message || parsed.error || `HTTP ${res.status}`;
      } catch (_) {
        return `HTTP ${res.status}: ${text.slice(0, 120)}`;
      }
    } catch (_) {
      return `HTTP ${res.status}`;
    }
  };

  return {
    url,
    async selectAll(table, orderBy = 'created_at.asc') {
      try {
        const res = await fetch(`${url}/rest/v1/${table}?select=*&order=${encodeURIComponent(orderBy)}`, {
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
        });
        if (!res.ok) return { data: null, error: new Error(await readErrorDetail(res)) };
        const data = await res.json();
        return { data, error: null };
      } catch (error) {
        return { data: null, error };
      }
    },
    async upsertSettings(row) {
      try {
        const res = await fetch(`${url}/rest/v1/keepsake_settings?on_conflict=id`, {
          method: 'POST',
          headers: {
            ...baseHeaders,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=representation',
          },
          body: JSON.stringify(row),
        });
        if (!res.ok) return { data: null, error: new Error(await readErrorDetail(res)) };
        const data = await res.json();
        return { data, error: null };
      } catch (error) {
        return { data: null, error };
      }
    },
    async insertRow(table, row) {
      try {
        const res = await fetch(`${url}/rest/v1/${table}`, {
          method: 'POST',
          headers: {
            ...baseHeaders,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify(row),
        });
        if (!res.ok) return { data: null, error: new Error(await readErrorDetail(res)) };
        const data = await res.json();
        return { data, error: null };
      } catch (error) {
        return { data: null, error };
      }
    },
    async deleteRow(table, id) {
      try {
        const res = await fetch(`${url}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: baseHeaders,
        });
        if (!res.ok) return { error: new Error(await readErrorDetail(res)) };
        return { error: null };
      } catch (error) {
        return { error };
      }
    },
    async uploadFile(bucket, path, blob, contentType) {
      try {
        const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
          method: 'POST',
          headers: {
            ...baseHeaders,
            'Content-Type': contentType || 'application/octet-stream',
            'x-upsert': 'true',
          },
          body: blob,
        });
        if (!res.ok) {
          return { publicUrl: null, error: new Error(await readErrorDetail(res)) };
        }
        const publicUrl = `${url}/storage/v1/object/public/${bucket}/${path}`;
        return { publicUrl, error: null };
      } catch (error) {
        return { publicUrl: null, error };
      }
    },
  };
}

// ============================================================================
// 3. TOP-LEVEL ERROR BOUNDARY & GLOBAL CRASH HANDLER (NO BLANK SCREEN)
// ============================================================================
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan saat memuat halaman kenangan.',
    };
  }

  componentDidCatch(error, info) {
    if (typeof console !== 'undefined') {
      console.error('Keepsake ErrorBoundary:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF5EE] text-[#3A232B] font-body flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFDF9] border border-[#EBD8DD] rounded-3xl p-6 shadow-md text-center">
            <p className="text-xs uppercase tracking-widest text-[#B76E79] font-semibold mb-2">
              Pemulihan Halaman
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#3A232B] mb-2">
              Halaman Terhenti Sejenak
            </h1>
            <p className="text-sm text-[#7A5A65] mb-4 leading-relaxed">
              Aplikasi menangkap kendala teknis agar layar tidak kosong. Silakan muat ulang halaman ini.
            </p>
            <div className="bg-[#FFF0F5] border border-[#EBD8DD] rounded-xl p-3 text-left text-xs text-[#3A232B] font-mono break-words mb-5">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 px-5 rounded-full bg-[#B76E79] text-white font-semibold text-sm shadow-sm hover:opacity-95 transition-opacity"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 4. CONSTANTS: 16 AUTHENTIC FLOWERS, WRAPPINGS, RIBBONS & DEFAULT SETTINGS
// ============================================================================
const RELATIONSHIP_START_ISO = '2026-05-02T19:06:00+07:00';
const CAPSULE_UNLOCK_ISO = '2026-12-31T00:00:00+07:00';

const FLOWER_CATALOG = [
  {
    id: 'lily-stargazer',
    name: 'Lily Stargazer',
    accent: '#C93B76',
    secondary: '#F8D7E4',
    defaultMeaning: 'Kekaguman yang tulus, ketulusan hati, dan harapan besar untuk masa depan bersama.',
  },
  {
    id: 'pink-peony',
    name: 'Pink Peony',
    accent: '#E88FA6',
    secondary: '#FCE4EC',
    defaultMeaning: 'Kasih sayang yang hangat, kelembutan, dan doa untuk kebahagiaan bersama.',
  },
  {
    id: 'mawar-merah-velvet',
    name: 'Mawar Merah Velvet',
    accent: '#9E1B32',
    secondary: '#D9536F',
    defaultMeaning: 'Cinta yang mendalam, kesungguhan perasaan, dan rasa hormat kepada pasangan.',
  },
  {
    id: 'mawar-pink-pastel',
    name: 'Mawar Pink Pastel',
    accent: '#F0A6B8',
    secondary: '#FDE8EE',
    defaultMeaning: 'Rasa syukur, apresiasi yang tulus, dan kekaguman yang manis.',
  },
  {
    id: 'tulip-putih',
    name: 'Tulip Putih',
    accent: '#F4EFEA',
    secondary: '#DFD5CA',
    defaultMeaning: 'Ketulusan niat, kemurnian perasaan, dan awal yang bersih.',
  },
  {
    id: 'tulip-pink-pastel',
    name: 'Tulip Pink Pastel',
    accent: '#F3A8BC',
    secondary: '#FBE3EA',
    defaultMeaning: 'Perhatian yang tulus, kehangatan, dan harapan baik untuk hari-hari ke depan.',
  },
  {
    id: 'daisy-putih',
    name: 'Daisy Putih',
    accent: '#FFFDF9',
    secondary: '#E8B84B',
    defaultMeaning: 'Kesetiaan, kesederhanaan, dan ketulusan cinta yang apa adanya.',
  },
  {
    id: 'chamomile-mini',
    name: 'Chamomile Mini',
    accent: '#FFF9EC',
    secondary: '#D99B26',
    defaultMeaning: 'Ketenangan, kesabaran, dan kenyamanan di tengah kesibukan.',
  },
  {
    id: 'bunga-matahari',
    name: 'Bunga Matahari',
    accent: '#E8A825',
    secondary: '#5C3A21',
    defaultMeaning: 'Kesetiaan yang teguh, kehangatan, dan keceriaan yang selalu menyertai.',
  },
  {
    id: 'ranunculus-peach',
    name: 'Ranunculus Peach',
    accent: '#F2A384',
    secondary: '#FDE2D4',
    defaultMeaning: 'Daya tarik dan pesona yang memikat hati.',
  },
  {
    id: 'anemone-putih',
    name: 'Anemone Putih',
    accent: '#FAF6F2',
    secondary: '#2E2330',
    defaultMeaning: 'Ketulusan dalam menjaga dan menanti momen berharga bersama.',
  },
  {
    id: 'sweet-pea-pastel',
    name: 'Sweet Pea Pastel',
    accent: '#E7B4D4',
    secondary: '#F8E7F2',
    defaultMeaning: 'Rasa terima kasih atas waktu dan kenangan manis yang telah dilalui bersama.',
  },
  {
    id: 'hydrangea-pastel',
    name: 'Hydrangea Pastel',
    accent: '#B9CBE8',
    secondary: '#E6EEF9',
    defaultMeaning: 'Pengertian yang dalam dan perasaan yang tulus dari hati ke hati.',
  },
  {
    id: 'forget-me-not',
    name: 'Forget-Me-Not',
    accent: '#7EA8DE',
    secondary: '#F4D36E',
    defaultMeaning: 'Cinta sejati dan kenangan yang akan selalu diingat.',
  },
  {
    id: 'lavender',
    name: 'Lavender',
    accent: '#9B7EDE',
    secondary: '#D9CCF5',
    defaultMeaning: 'Pengabdian, ketenangan, dan rasa percaya yang mendalam.',
  },
  {
    id: 'babys-breath-eucalyptus',
    name: "Baby's Breath & Eucalyptus",
    accent: '#88A88A',
    secondary: '#FFFDF9',
    defaultMeaning: 'Ketulusan cinta yang abadi serta perlindungan dan kesegaran baru.',
  },
];

const WRAPPING_OPTIONS = [
  { id: 'kraft', name: 'Kraft Hangat', color: '#DFC7AC', inner: '#F7EFE4' },
  { id: 'blush', name: 'Blush Silk', color: '#F2CED6', inner: '#FFF3F6' },
  { id: 'ivory', name: 'Ivory Linen', color: '#EFE6DA', inner: '#FFFDF9' },
  { id: 'sage', name: 'Sage Mist', color: '#CBD8C8', inner: '#F3F7F2' },
];

const RIBBON_OPTIONS = [
  { id: 'rosegold', name: 'Rose Gold', color: '#B76E79' },
  { id: 'burgundy', name: 'Burgundy', color: '#7A2E43' },
  { id: 'champagne', name: 'Champagne', color: '#C8A97E' },
  { id: 'dusty', name: 'Dusty Pink', color: '#D48A99' },
];

const DEFAULT_SETTINGS = {
  id: 1,
  pin_code: '020526',
  admin_password: '020599',
  bgm_url: '',
  love_letter: '',
  open_when_notes: [],
  date_vouchers: [],
  capsule_message: '',
  wa_stats: null,
  flower_bouquet: {
    wrappingColor: '#DFC7AC',
    ribbonColor: '#B76E79',
    hangTag: 'Untuk Kiran',
    stems: [
      {
        id: 'stem-hero-lily',
        flowerId: 'lily-stargazer',
        isCenterpiece: true,
        personalNote: '',
      },
      {
        id: 'stem-peony-1',
        flowerId: 'pink-peony',
        isCenterpiece: false,
        personalNote: '',
      },
      {
        id: 'stem-tulip-1',
        flowerId: 'tulip-putih',
        isCenterpiece: false,
        personalNote: '',
      },
      {
        id: 'stem-rose-1',
        flowerId: 'mawar-pink-pastel',
        isCenterpiece: false,
        personalNote: '',
      },
      {
        id: 'stem-breath-1',
        flowerId: 'babys-breath-eucalyptus',
        isCenterpiece: false,
        personalNote: '',
      },
    ],
  },
};

const CHAPTERS = [
  { id: 1, short: 'Sampul', title: 'Sampul & Hitung Waktu Kita' },
  { id: 2, short: 'Buket Bunga', title: 'Buket Bunga untuk Kiran' },
  { id: 3, short: 'Kilas Chat', title: 'Kilas Balik Chat WhatsApp' },
  { id: 4, short: 'Galeri Foto', title: 'Galeri Foto Polaroid' },
  { id: 5, short: 'Surat & Voucher', title: 'Surat Cinta & Voucher Kencan' },
  { id: 6, short: 'Kapsul 2027', title: 'Kapsul Tahun Baru 2027' },
];

// ============================================================================
// 5. BOTANICAL FLOWER SVG ARTWORK (16 DISTINCT HAND-CRAFTED BLOOMS)
// ============================================================================
function FlowerArtwork({ flowerId, size = 72 }) {
  switch (flowerId) {
    case 'lily-stargazer':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <defs>
            <radialGradient id="lilyPetalGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D8E59A" />
              <stop offset="28%" stopColor="#C92A6D" />
              <stop offset="76%" stopColor="#E975A4" />
              <stop offset="100%" stopColor="#FFF7FA" />
            </radialGradient>
          </defs>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <path
                d="M50 50 C41 34, 42 13, 50 5 C58 13, 59 34, 50 50 Z"
                fill="url(#lilyPetalGrad)"
                stroke="#FFF7FA"
                strokeWidth="1.5"
              />
              <path d="M50 46 L50 15" stroke="#9B1B52" strokeWidth="1.1" strokeLinecap="round" />
              <circle cx="47" cy="31" r="1.1" fill="#7B103E" />
              <circle cx="53" cy="29" r="1.1" fill="#7B103E" />
              <circle cx="48" cy="24" r="1" fill="#7B103E" />
              <circle cx="52" cy="22" r="1" fill="#7B103E" />
            </g>
          ))}
          {[
            { x: 43, y: 38 },
            { x: 57, y: 38 },
            { x: 41, y: 50 },
            { x: 59, y: 50 },
            { x: 45, y: 60 },
            { x: 55, y: 60 },
          ].map((st, idx) => (
            <g key={idx}>
              <line x1="50" y1="50" x2={st.x} y2={st.y} stroke="#C7D97D" strokeWidth="1.3" />
              <ellipse
                cx={st.x}
                cy={st.y}
                rx="2.6"
                ry="1.4"
                transform={`rotate(${idx * 35} ${st.x} ${st.y})`}
                fill="#D46A27"
              />
            </g>
          ))}
          <circle cx="50" cy="50" r="3.2" fill="#B8D468" />
        </svg>
      );

    case 'pink-peony':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="36" fill="#F8C8D6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="50"
              cy="28"
              rx="16"
              ry="20"
              transform={`rotate(${deg} 50 50)`}
              fill="#F2A4BA"
              fillOpacity="0.85"
              stroke="#FCE3EB"
              strokeWidth="1"
            />
          ))}
          {[22, 67, 112, 157, 202, 247, 292, 337].map((deg) => (
            <ellipse
              key={deg}
              cx="50"
              cy="35"
              rx="12"
              ry="15"
              transform={`rotate(${deg} 50 50)`}
              fill="#E57E9B"
              fillOpacity="0.88"
            />
          ))}
          <circle cx="50" cy="50" r="11" fill="#D46283" />
          <circle cx="50" cy="50" r="5" fill="#F6D07A" />
        </svg>
      );

    case 'mawar-merah-velvet':
    case 'mawar-pink-pastel': {
      const isRed = flowerId === 'mawar-merah-velvet';
      const outer = isRed ? '#8F162B' : '#F2B2C2';
      const mid = isRed ? '#B5223B' : '#F7C9D4';
      const inner = isRed ? '#D63B56' : '#FDE4EB';
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="33" fill={outer} />
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M50 50 C30 34, 34 15, 50 15 C66 15, 70 34, 50 50 Z"
              transform={`rotate(${deg} 50 50)`}
              fill={mid}
              stroke={outer}
              strokeWidth="1.2"
            />
          ))}
          {[36, 108, 180, 252, 324].map((deg) => (
            <path
              key={deg}
              d="M50 50 C36 39, 39 25, 50 25 C61 25, 64 39, 50 50 Z"
              transform={`rotate(${deg} 50 50)`}
              fill={inner}
              stroke={mid}
              strokeWidth="1"
            />
          ))}
          <circle cx="50" cy="50" r="8" fill={outer} />
        </svg>
      );
    }

    case 'tulip-putih':
    case 'tulip-pink-pastel': {
      const main = flowerId === 'tulip-putih' ? '#FAF6F0' : '#F5AFC2';
      const side = flowerId === 'tulip-putih' ? '#EDE4D8' : '#E892AA';
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path
            d="M32 54 C26 36, 32 18, 44 16 C48 26, 48 44, 46 66 C38 66, 34 60, 32 54 Z"
            fill={side}
            stroke="#D6C7B8"
            strokeWidth="1"
          />
          <path
            d="M68 54 C74 36, 68 18, 56 16 C52 26, 52 44, 54 66 C62 66, 66 60, 68 54 Z"
            fill={side}
            stroke="#D6C7B8"
            strokeWidth="1"
          />
          <path
            d="M50 14 C38 22, 36 48, 42 68 C47 71, 53 71, 58 68 C64 48, 62 22, 50 14 Z"
            fill={main}
            stroke="#D8C9BA"
            strokeWidth="1.1"
          />
        </svg>
      );
    }

    case 'daisy-putih':
    case 'chamomile-mini': {
      const isChamo = flowerId === 'chamomile-mini';
      const petalCount = isChamo ? 12 : 14;
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          {Array.from({ length: petalCount }).map((_, idx) => {
            const deg = (360 / petalCount) * idx;
            return (
              <ellipse
                key={idx}
                cx="50"
                cy={isChamo ? '29' : '24'}
                rx={isChamo ? '4.5' : '5.5'}
                ry={isChamo ? '15' : '20'}
                transform={`rotate(${deg} 50 50)`}
                fill="#FFFDF9"
                stroke="#E7DDD2"
                strokeWidth="0.9"
              />
            );
          })}
          <circle cx="50" cy="50" r={isChamo ? '11' : '12'} fill="#E8AE2B" />
          <circle cx="47" cy="47" r="4" fill="#F6CD5B" />
        </svg>
      );
    }

    case 'bunga-matahari':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          {Array.from({ length: 16 }).map((_, idx) => {
            const deg = idx * 22.5;
            return (
              <path
                key={idx}
                d="M50 50 L44 16 L50 8 L56 16 Z"
                transform={`rotate(${deg} 50 50)`}
                fill={idx % 2 === 0 ? '#F2B429' : '#E09A19'}
              />
            );
          })}
          <circle cx="50" cy="50" r="18" fill="#4E311D" />
          <circle cx="50" cy="50" r="13" fill="#6B4429" stroke="#3B2313" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      );

    case 'ranunculus-peach':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          {[32, 26, 20, 14, 8].map((r, idx) => (
            <circle
              key={r}
              cx="50"
              cy="50"
              r={r}
              fill={idx % 2 === 0 ? '#F5A687' : '#FAD0BC'}
              stroke="#E58967"
              strokeWidth="1.2"
              strokeDasharray={idx === 0 ? 'none' : '8 3'}
            />
          ))}
        </svg>
      );

    case 'anemone-putih':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="50"
              cy="28"
              rx="15"
              ry="20"
              transform={`rotate(${deg} 50 50)`}
              fill="#FAF6F2"
              stroke="#E2D7CC"
              strokeWidth="1.1"
            />
          ))}
          <circle cx="50" cy="50" r="12" fill="#2A1F2D" />
          <circle cx="50" cy="50" r="15" stroke="#46374B" strokeWidth="2" strokeDasharray="2 3" />
        </svg>
      );

    case 'sweet-pea-pastel':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path d="M50 56 C24 44, 24 18, 50 22 C76 18, 76 44, 50 56 Z" fill="#ECC1DC" />
          <path d="M50 62 C30 56, 30 34, 50 38 C70 34, 70 56, 50 62 Z" fill="#F8E2F0" />
          <circle cx="50" cy="48" r="6" fill="#D595BF" />
        </svg>
      );

    case 'hydrangea-pastel':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          {[
            { x: 38, y: 38, c: '#B4C9EB' },
            { x: 62, y: 38, c: '#C8D9F3' },
            { x: 36, y: 60, c: '#C4BBE8' },
            { x: 64, y: 60, c: '#B4C9EB' },
            { x: 50, y: 49, c: '#DCE7F9' },
          ].map((fl, idx) => (
            <g key={idx} transform={`translate(${fl.x}, ${fl.y})`}>
              <circle cx="-7" cy="0" r="7" fill={fl.c} />
              <circle cx="7" cy="0" r="7" fill={fl.c} />
              <circle cx="0" cy="-7" r="7" fill={fl.c} />
              <circle cx="0" cy="7" r="7" fill={fl.c} />
              <circle cx="0" cy="0" r="2.5" fill="#FFFDF9" />
            </g>
          ))}
        </svg>
      );

    case 'forget-me-not':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          {[
            { x: 36, y: 40 },
            { x: 64, y: 42 },
            { x: 50, y: 64 },
          ].map((fl, idx) => (
            <g key={idx} transform={`translate(${fl.x}, ${fl.y})`}>
              {[0, 72, 144, 216, 288].map((deg) => (
                <circle
                  key={deg}
                  cx="0"
                  cy="-8"
                  r="6"
                  transform={`rotate(${deg})`}
                  fill="#7FA9E0"
                />
              ))}
              <circle cx="0" cy="0" r="4" fill="#F5D368" />
            </g>
          ))}
        </svg>
      );

    case 'lavender':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <line x1="50" y1="84" x2="50" y2="20" stroke="#6E8D6F" strokeWidth="2.5" strokeLinecap="round" />
          {[22, 31, 40, 49, 58, 67].map((y, idx) => (
            <g key={y}>
              <ellipse cx="44" cy={y} rx="5.5" ry="3.8" transform={`rotate(-25 44 ${y})`} fill={idx % 2 === 0 ? '#9779DC' : '#B198E8'} />
              <ellipse cx="56" cy={y + 2} rx="5.5" ry="3.8" transform={`rotate(25 56 ${y + 2})`} fill={idx % 2 === 0 ? '#B198E8' : '#8A6AD1'} />
            </g>
          ))}
        </svg>
      );

    case 'babys-breath-eucalyptus':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path d="M50 82 Q44 50 36 22" stroke="#6E8F71" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M50 82 Q58 52 66 24" stroke="#6E8F71" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="36" cy="48" rx="9" ry="5.5" transform="rotate(-35 36 48)" fill="#8CAB8E" />
          <ellipse cx="64" cy="46" rx="9" ry="5.5" transform="rotate(35 64 46)" fill="#9BB89D" />
          {[
            { x: 36, y: 24 },
            { x: 48, y: 30 },
            { x: 64, y: 26 },
            { x: 54, y: 42 },
            { x: 42, y: 58 },
          ].map((dot, idx) => (
            <circle key={idx} cx={dot.x} cy={dot.y} r="4.5" fill="#FFFDF9" stroke="#E0D6CC" strokeWidth="1" />
          ))}
        </svg>
      );
  }
}

// ============================================================================
// 6. REUSABLE BOUQUET INTERACTIVE CANVAS (SHARED BY KIRAN & ADMIN PREVIEW)
// ============================================================================
function BouquetInteractiveCanvas({
  bouquet,
  selectedStemId,
  onSelectStem,
  isAdminPreview = false,
}) {
  const stems =
    Array.isArray(bouquet?.stems) && bouquet.stems.length > 0
      ? bouquet.stems
      : DEFAULT_SETTINGS.flower_bouquet.stems;

  const wrapObj =
    WRAPPING_OPTIONS.find((w) => w.color === bouquet?.wrappingColor) || WRAPPING_OPTIONS[0];
  const ribbonColor = bouquet?.ribbonColor || '#B76E79';
  const hangTag = bouquet?.hangTag || 'Untuk Kiran';

  // Arrange stems organically around the tied waist with depth layering
  const arrangedStems = useMemo(() => {
    const heroIndex = stems.findIndex((s) => s.isCenterpiece || s.flowerId === 'lily-stargazer');
    const ordered = [...stems];
    if (heroIndex > 0) {
      const [hero] = ordered.splice(heroIndex, 1);
      ordered.unshift(hero);
    }

    const slots = [
      { x: 162, y: 122, ctrlX: 161, ctrlY: 192, scale: 1.22, rot: -2, z: 32 },
      { x: 108, y: 124, ctrlX: 128, ctrlY: 190, scale: 0.94, rot: -18, z: 24 },
      { x: 214, y: 126, ctrlX: 194, ctrlY: 192, scale: 0.94, rot: 17, z: 24 },
      { x: 78, y: 152, ctrlX: 112, ctrlY: 204, scale: 0.88, rot: -28, z: 20 },
      { x: 242, y: 150, ctrlX: 208, ctrlY: 202, scale: 0.88, rot: 27, z: 20 },
      { x: 128, y: 158, ctrlX: 142, ctrlY: 206, scale: 0.92, rot: -9, z: 27 },
      { x: 196, y: 158, ctrlX: 180, ctrlY: 206, scale: 0.92, rot: 10, z: 27 },
      { x: 102, y: 94, ctrlX: 126, ctrlY: 175, scale: 0.82, rot: -14, z: 14 },
      { x: 220, y: 96, ctrlX: 196, ctrlY: 176, scale: 0.82, rot: 15, z: 14 },
      { x: 160, y: 80, ctrlX: 160, ctrlY: 168, scale: 0.84, rot: 3, z: 12 },
      { x: 68, y: 122, ctrlX: 108, ctrlY: 190, scale: 0.78, rot: -32, z: 11 },
      { x: 252, y: 122, ctrlX: 212, ctrlY: 190, scale: 0.78, rot: 31, z: 11 },
    ];

    return ordered.map((stem, idx) => {
      const slot = slots[idx % slots.length];
      const meta = FLOWER_CATALOG.find((f) => f.id === stem.flowerId) || FLOWER_CATALOG[0];
      return {
        ...stem,
        meta,
        slot,
      };
    });
  }, [stems]);

  const activeStem = arrangedStems.find((s) => s.id === selectedStemId) || null;
  const hasPersonalNote = Boolean(
    activeStem?.personalNote && activeStem.personalNote.trim().length > 0
  );

  return (
    <div className="w-full flex flex-col items-center">
      {/* Organic Florist Bouquet Stage */}
      <div className="relative w-full max-w-[340px] h-[350px] mx-auto select-none flex items-center justify-center">
        {/* Back Layer: Soft Korean Florist Wrapping Sheets, Curved Stems & Botanical Foliage */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 340 350"
          fill="none"
        >
          <defs>
            <linearGradient id="bouquetWrapOuter" x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stopColor={wrapObj.inner} />
              <stop offset="55%" stopColor={wrapObj.color} />
              <stop offset="100%" stopColor={wrapObj.color} stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id="bouquetWrapFold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="50%" stopColor={wrapObj.inner} stopOpacity="0.88" />
              <stop offset="100%" stopColor="#8C6E58" stopOpacity="0.16" />
            </linearGradient>
            <filter id="bouquetSoftShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#5C3A44" floodOpacity="0.14" />
            </filter>
          </defs>

          <ellipse cx="170" cy="328" rx="68" ry="10" fill="#B76E79" fillOpacity="0.12" />

          {/* Multi-layered Curved Korean Florist Wrapping Sheets */}
          <g filter="url(#bouquetSoftShadow)">
            <path
              d="M94 128 C112 72, 146 52, 170 50 C194 52, 228 72, 246 128 C256 162, 228 238, 208 312 C192 318, 148 318, 132 312 C112 238, 84 162, 94 128 Z"
              fill="url(#bouquetWrapOuter)"
              stroke="#D2B9A3"
              strokeWidth="1.2"
            />
            <path
              d="M52 146 C62 98, 98 78, 132 94 C154 106, 166 178, 168 256 L134 312 C108 264, 44 192, 52 146 Z"
              fill="url(#bouquetWrapFold)"
              stroke="#DEC7B2"
              strokeWidth="1.1"
            />
            <path
              d="M288 146 C278 98, 242 78, 208 94 C186 106, 174 178, 172 256 L206 312 C232 264, 296 192, 288 146 Z"
              fill="url(#bouquetWrapFold)"
              stroke="#DEC7B2"
              strokeWidth="1.1"
            />
            <path
              d="M84 134 Q112 94 142 114 Q170 84 198 114 Q228 94 256 134 C244 176, 204 218, 170 226 C136 218, 96 176, 84 134 Z"
              fill="#FFFDF9"
              fillOpacity="0.68"
              stroke="#EFE3D8"
              strokeWidth="1"
            />
          </g>

          {/* Botanical Greenery: Eucalyptus Branches & Baby's Breath */}
          <g opacity="0.92">
            <path
              d="M168 242 Q118 192 72 134"
              stroke="#6F8F72"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {[
              { x: 118, y: 186, rot: -45 },
              { x: 102, y: 168, rot: -40 },
              { x: 86, y: 150, rot: -35 },
              { x: 132, y: 178, rot: 25 },
              { x: 114, y: 156, rot: 20 },
              { x: 96, y: 138, rot: 18 },
            ].map((lf, idx) => (
              <ellipse
                key={`euc-l-${idx}`}
                cx={lf.x}
                cy={lf.y}
                rx="8.5"
                ry="5.2"
                transform={`rotate(${lf.rot} ${lf.x} ${lf.y})`}
                fill={idx % 2 === 0 ? '#87A88A' : '#9AB89C'}
              />
            ))}

            <path
              d="M172 242 Q222 192 268 134"
              stroke="#6F8F72"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {[
              { x: 222, y: 186, rot: 45 },
              { x: 238, y: 168, rot: 40 },
              { x: 254, y: 150, rot: 35 },
              { x: 208, y: 178, rot: -25 },
              { x: 226, y: 156, rot: -20 },
              { x: 244, y: 138, rot: -18 },
            ].map((lf, idx) => (
              <ellipse
                key={`euc-r-${idx}`}
                cx={lf.x}
                cy={lf.y}
                rx="8.5"
                ry="5.2"
                transform={`rotate(${lf.rot} ${lf.x} ${lf.y})`}
                fill={idx % 2 === 0 ? '#87A88A' : '#9AB89C'}
              />
            ))}

            {[
              { x: 94, y: 112 },
              { x: 134, y: 92 },
              { x: 206, y: 92 },
              { x: 246, y: 112 },
              { x: 88, y: 168 },
              { x: 252, y: 168 },
              { x: 146, y: 144 },
              { x: 194, y: 144 },
            ].map((bb, idx) => (
              <g key={`bb-${idx}`}>
                <circle cx={bb.x} cy={bb.y} r="3.2" fill="#FFFDF9" stroke="#E5DDD5" strokeWidth="0.8" />
                <circle cx={bb.x + 5} cy={bb.y - 3} r="2.6" fill="#FFFDF9" stroke="#E5DDD5" strokeWidth="0.7" />
                <circle cx={bb.x - 4} cy={bb.y + 4} r="2.4" fill="#FFFDF9" stroke="#E5DDD5" strokeWidth="0.7" />
              </g>
            ))}
          </g>

          {/* Naturally Curved Stems Converging Into Tied Waist */}
          {arrangedStems.map((item) => {
            const sx = item.slot.x + 10;
            const sy = item.slot.y + 18;
            const cx = item.slot.ctrlX + 10;
            const cy = item.slot.ctrlY + 12;
            return (
              <path
                key={`stem-curve-${item.id}`}
                d={`M ${sx} ${sy} Q ${cx} ${cy} 170 314`}
                stroke="#648366"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            );
          })}
        </svg>

        {/* Interactive Flower Blooms */}
        {arrangedStems.map((item) => {
          const isSelected = item.id === selectedStemId;
          const isHero = item.isCenterpiece || item.flowerId === 'lily-stargazer';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectStem(isSelected ? null : item.id)}
              aria-label={`Lihat makna ${item.meta.name}`}
              style={{
                left: `${((item.slot.x + 10) / 340) * 100}%`,
                top: `${((item.slot.y + 8) / 350) * 100}%`,
                zIndex: isSelected ? 45 : item.slot.z,
                transform: `translate(-50%, -50%) scale(${
                  isSelected ? item.slot.scale * 1.12 : item.slot.scale
                }) rotate(${item.slot.rot}deg)`,
              }}
              className={`absolute transition-transform duration-300 rounded-full p-1 focus:outline-none cursor-pointer drop-shadow-sm ${
                isSelected
                  ? 'ring-2 ring-[#B76E79] bg-[#FFFDF9]/85 shadow-lg'
                  : 'hover:scale-105'
              }`}
            >
              {isHero && (
                <span className="absolute inset-0 rounded-full bg-[#F5D38E]/35 blur-md pointer-events-none" />
              )}
              <FlowerArtwork flowerId={item.flowerId} size={74} />
            </button>
          );
        })}

        {/* Front Layer: Overlapping Draped Florist Paper Skirts, Silk Ribbon Bow & Hang-Tag */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-30"
          viewBox="0 0 340 350"
          fill="none"
        >
          <path
            d="M66 178 C98 188, 138 206, 174 234 L196 316 C168 322, 134 318, 118 310 C98 262, 76 218, 66 178 Z"
            fill={wrapObj.color}
            stroke="#C9AF96"
            strokeWidth="1.2"
          />
          <path
            d="M76 184 C108 196, 142 214, 170 238 L142 314 C126 312, 118 308, 118 308 C100 264, 84 222, 76 184 Z"
            fill="#FFFFFF"
            fillOpacity="0.16"
          />
          <path
            d="M274 176 C242 186, 200 206, 162 236 L142 316 C172 322, 206 318, 222 310 C242 262, 264 218, 274 176 Z"
            fill={wrapObj.color}
            stroke="#C5AA90"
            strokeWidth="1.3"
          />
          <path
            d="M274 176 C242 186, 200 206, 162 236 L176 244 C208 216, 244 196, 274 176 Z"
            fill="#4A3224"
            fillOpacity="0.12"
          />
          <path
            d="M138 256 L202 256 L224 316 C192 326, 148 326, 116 316 L138 256 Z"
            fill={wrapObj.inner}
            fillOpacity="0.65"
            stroke="#D2B8A0"
            strokeWidth="1"
          />

          {/* Textured Silk Ribbon Band & Curved Bow Loops */}
          <path
            d="M134 246 Q170 253 206 246 L203 258 Q170 265 137 258 Z"
            fill={ribbonColor}
          />
          <path
            d="M170 252 C144 232, 124 246, 142 260 C154 268, 164 259, 170 252 Z"
            fill={ribbonColor}
          />
          <path
            d="M170 252 C196 232, 216 246, 198 260 C186 268, 176 259, 170 252 Z"
            fill={ribbonColor}
          />
          <path
            d="M167 256 C158 274, 146 292, 138 308 L148 305 C155 290, 164 274, 170 258 Z"
            fill={ribbonColor}
          />
          <path
            d="M173 256 C182 274, 194 292, 202 308 L192 305 C185 290, 176 274, 170 258 Z"
            fill={ribbonColor}
          />
          <rect x="164" y="246" width="12" height="12" rx="4" fill={ribbonColor} />
          <path
            d="M172 256 Q196 270 214 282"
            stroke="#A88E74"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>

        {/* Handwritten Florist Hang-Tag */}
        {hangTag && (
          <div
            style={{ zIndex: 35 }}
            className="absolute right-3 bottom-7 rotate-6 bg-[#FFFDF9] border border-[#DFCBB8] px-3 py-1.5 rounded-md shadow-sm pointer-events-none max-w-[142px]"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[#D8C3A5] mx-auto mb-0.5" />
            <p className="font-hand text-base leading-tight text-[#3A232B] text-center break-words">
              {hangTag}
            </p>
          </div>
        )}
      </div>

      {!activeStem && (
        <p className="text-xs text-[#7A5A65] text-center mt-1 mb-2">
          Ketuk salah satu bunga di atas untuk melihat maknanya
        </p>
      )}

      {/* Tap-Only Flower Meaning Card (Hidden Until Tapped) */}
      {activeStem && (
        <div className="w-full mt-2 bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-4 shadow-sm transition-all">
          <div className="flex items-start justify-between gap-2">
            <div>
              {(activeStem.isCenterpiece || activeStem.flowerId === 'lily-stargazer') && (
                <span className="inline-block text-[11px] font-medium tracking-wide uppercase text-[#B76E79] bg-[#FFF0F5] px-2.5 py-0.5 rounded-full mb-1">
                  Bunga Spesial Hari Kita Jadian
                </span>
              )}
              <h4 className="font-display text-xl font-semibold text-[#3A232B]">
                {activeStem.meta.name}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onSelectStem(null)}
              aria-label="Tutup kartu makna bunga"
              className="p-1.5 rounded-full text-[#7A5A65] hover:bg-[#FFF0F5] hover:text-[#3A232B] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2.5 bg-[#FAF5EE] border border-[#EFE2D8] rounded-xl p-3">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#B76E79] mb-1">
              Makna Bunga
            </p>
            <p className="text-sm text-[#3A232B] leading-relaxed">
              {activeStem.meta.defaultMeaning}
            </p>
          </div>

          {hasPersonalNote && (
            <div className="mt-2.5 bg-[#FFF0F5]/75 border border-[#EBD8DD] rounded-xl p-3">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#C87A8A] mb-1">
                Catatan Pribadi dari Arkan
              </p>
              <p className="font-hand text-lg text-[#3A232B] leading-snug whitespace-pre-line">
                {activeStem.personalNote.trim()}
              </p>
            </div>
          )}

          {isAdminPreview && !hasPersonalNote && (
            <p className="mt-2 text-[11px] text-[#7A5A65] italic">
              Catatan pribadi kosong — bagian catatan tidak ditampilkan ke Kiran.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. WHATSAPP .TXT SMART PARSER (STRICT MEDIA FILTER + AUTO-HIGHLIGHT)
// ============================================================================
const MEDIA_NOISE_PATTERNS = [
  'omitted',
  '<media omitted>',
  'video omitted',
  'image omitted',
  'audio omitted',
  'sticker omitted',
  'gif omitted',
  'document omitted',
  'contact card omitted',
  'media tidak disertakan',
  'gambar tidak disertakan',
  'video tidak disertakan',
  'stiker tidak disertakan',
  'audio tidak disertakan',
  'dokumen tidak disertakan',
  'pesan ini telah dihapus',
  'this message was deleted',
  'you deleted this message',
  'anda telah menghapus pesan ini',
  'waiting for this message',
  'encrypted',
  'terenkripsi',
  'end-to-end',
  'null',
];

const STOPWORDS_ID_EN = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'dengan', 'ada', 'tidak', 'gak', 'ga',
  'nggak', 'ya', 'iya', 'aja', 'sih', 'kok', 'deh', 'dong', 'nih', 'tuh', 'kan', 'kalau', 'kalo',
  'sama', 'udah', 'sudah', 'belum', 'lagi', 'mau', 'bisa', 'juga', 'atau', 'tapi', 'tp', 'yg', 'dg',
  'dgn', 'dr', 'krn', 'karena', 'jadi', 'jd', 'apa', 'siapa', 'mana', 'kapan', 'gimana', 'kenapa',
  'the', 'and', 'to', 'of', 'a', 'in', 'is', 'it', 'you', 'i', 'for', 'on', 'with', 'as', 'at',
  'media', 'omitted', 'image', 'video', 'sticker', 'audio', 'gif', 'document', 'http', 'https', 'www', 'com',
]);

function normalizeSenderRole(rawSender) {
  const lower = (rawSender || '').toLowerCase();
  if (lower.includes('kiran') || lower.includes('almira') || lower.includes('dinda')) return 'Kiran';
  if (lower.includes('arkan')) return 'Arkan';
  return rawSender.trim() || 'Arkan';
}

function isStandaloneNoiseMessage(text) {
  const cleaned = text
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .toLowerCase();
  if (!cleaned) return true;
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return true;
  return MEDIA_NOISE_PATTERNS.some(
    (pat) => cleaned === pat || cleaned.includes('<media omitted>') || cleaned.includes('media tidak disertakan')
  );
}

function parseWhatsAppExport(rawText) {
  const cleanedRaw = rawText.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  const lines = cleanedRaw.split(/\r?\n/);

  // Matches both Android ("02/05/26, 19.06 - Sender: Msg") and iOS ("[02/05/26, 19:06:12] Sender: Msg")
  const lineRegex =
    /^(?:\[)?(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})[,\s]+(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s?[APMapm]{2})?)(?:\])?\s*(?:-|\u2013)?\s*([^:]+):\s*(.*)$/;

  const messages = [];
  let current = null;

  for (const line of lines) {
    const match = line.match(lineRegex);
    if (match) {
      if (current && !isStandaloneNoiseMessage(current.text)) {
        messages.push(current);
      }
      const [, dateStr, timeStr, rawSender, body] = match;
      current = {
        id: `wa-${messages.length + 1}-${dateStr}-${timeStr}`,
        dateStr: dateStr.trim(),
        timeStr: timeStr.trim().replace('.', ':'),
        sender: normalizeSenderRole(rawSender),
        rawSender: rawSender.trim(),
        text: body.trim(),
      };
    } else if (current && line.trim()) {
      current.text += `\n${line.trim()}`;
    }
  }
  if (current && !isStandaloneNoiseMessage(current.text)) {
    messages.push(current);
  }

  // Compute statistics
  let arkanCount = 0;
  let kiranCount = 0;
  const wordFreq = {};
  const hourFreq = {};
  const emojiFreq = {};
  const dateSet = new Set();

  const emojiRegex = /[\p{Extended_Pictographic}]/gu;

  for (const msg of messages) {
    if (msg.sender === 'Kiran') kiranCount += 1;
    else arkanCount += 1;

    dateSet.add(msg.dateStr);

    const hourMatch = msg.timeStr.match(/^(\d{1,2})/);
    if (hourMatch) {
      const hr = hourMatch[1].padStart(2, '0');
      hourFreq[hr] = (hourFreq[hr] || 0) + 1;
    }

    const emojis = msg.text.match(emojiRegex);
    if (emojis) {
      for (const em of emojis) {
        emojiFreq[em] = (emojiFreq[em] || 0) + 1;
      }
    }

    const words = msg.text
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[^\p{L}\p{N}\s']/gu, ' ')
      .split(/\s+/);

    for (const w of words) {
      if (w.length >= 3 && !STOPWORDS_ID_EN.has(w) && !/^\d+$/.test(w)) {
        wordFreq[w] = (wordFreq[w] || 0) + 1;
      }
    }
  }

  const total = messages.length || 1;
  const arkanPct = Math.round((arkanCount / total) * 100);
  const kiranPct = Math.max(0, 100 - arkanPct);

  const topWords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  const topEmojis = Object.entries(emojiFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([emoji, count]) => ({ emoji, count }));

  const peakHourEntry = Object.entries(hourFreq).sort((a, b) => b[1] - a[1])[0];
  const peakHour = peakHourEntry ? `${peakHourEntry[0]}:00 WIB` : '21:00 WIB';

  // Auto-Highlight Sweetest Messages (~90% Kiran, ~10% Arkan)
  const sweetKeywords = [
    'sayang', 'cinta', 'kangen', 'rindu', 'makasih', 'terima kasih', 'bangga', 'bahagia',
    'selalu', 'bersama', 'cantik', 'manis', 'lucu', 'peluk', 'doa', 'semangat', 'suka',
    'home', 'rumah', 'love', 'miss', 'thank', 'happy', 'forever', 'kiran', 'arkan',
  ];

  const candidatePool = messages
    .filter((m) => m.text.length >= 12 && m.text.length <= 340)
    .map((m) => {
      const lower = m.text.toLowerCase();
      let score = 0;
      for (const kw of sweetKeywords) {
        if (lower.includes(kw)) score += 3;
      }
      if (m.text.length >= 35 && m.text.length <= 240) score += 2;
      if (emojiRegex.test(m.text)) score += 2;
      return { ...m, score };
    })
    .filter((m) => m.score >= 3);

  const kiranPool = candidatePool
    .filter((m) => m.sender === 'Kiran')
    .sort((a, b) => b.score - a.score);

  const arkanPool = candidatePool
    .filter((m) => m.sender !== 'Kiran')
    .sort((a, b) => b.score - a.score);

  const totalTarget = 30;
  const targetKiranCount = 27; // 90% Kiran
  const targetArkanCount = 3;  // 10% Arkan

  const pickedKiran = kiranPool.slice(0, targetKiranCount);
  const pickedArkan = arkanPool.slice(0, targetArkanCount);

  let scored = [...pickedKiran, ...pickedArkan];
  if (scored.length < totalTarget) {
    const usedIds = new Set(scored.map((m) => m.id));
    const remainingFill = [...kiranPool, ...arkanPool]
      .filter((m) => !usedIds.has(m.id))
      .sort((a, b) => b.score - a.score)
      .slice(0, totalTarget - scored.length);
    scored = [...scored, ...remainingFill];
  }

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return {
    messages,
    sweetRecommendations: scored,
    stats: {
      totalMessages: messages.length,
      arkanCount,
      kiranCount,
      arkanPct,
      kiranPct,
      activeDays: dateSet.size,
      peakHour,
      topWords,
      topEmojis,
      lastUpdated: todayFormatted,
    },
  };
}

// ============================================================================
// 8. IMAGE COMPRESSION HELPER (<canvas> MAX 1400PX, JPEG 0.82)
// ============================================================================
function compressImageFile(file, maxDim = 1400, quality = 0.82) {
  return new Promise((resolve) => {
    let settled = false;
    let objectUrl = '';

    const finishWithFallback = () => {
      if (settled) return;
      settled = true;
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch (_) {}
      }
      resolve(file);
    };

    const timeoutId = setTimeout(() => {
      finishWithFallback();
    }, 6000);

    try {
      const img = new Image();
      objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        if (settled) return;
        try {
          URL.revokeObjectURL(objectUrl);
          objectUrl = '';
          let { width, height } = img;
          if (!width || !height) {
            clearTimeout(timeoutId);
            finishWithFallback();
            return;
          }
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            clearTimeout(timeoutId);
            finishWithFallback();
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              clearTimeout(timeoutId);
              if (settled) return;
              settled = true;
              if (blob && blob.size > 0) {
                resolve(blob);
              } else {
                resolve(file);
              }
            },
            'image/jpeg',
            quality
          );
        } catch (_) {
          clearTimeout(timeoutId);
          finishWithFallback();
        }
      };

      img.onerror = () => {
        clearTimeout(timeoutId);
        finishWithFallback();
      };

      img.src = objectUrl;
    } catch (_) {
      clearTimeout(timeoutId);
      finishWithFallback();
    }
  });
}

// ============================================================================
// 9. AMBIENT PETALS OVERLAY (GPU-COMPOSITED, CAPPED AT 8 PETALS)
// ============================================================================
function AmbientPetals() {
  const petals = useMemo(
    () => [
      { left: '8%', delay: '0s', dur: '16s', size: 12 },
      { left: '22%', delay: '4s', dur: '19s', size: 10 },
      { left: '39%', delay: '2s', dur: '17s', size: 14 },
      { left: '54%', delay: '7s', dur: '21s', size: 11 },
      { left: '71%', delay: '1s', dur: '18s', size: 13 },
      { left: '86%', delay: '5s', dur: '20s', size: 10 },
    ],
    []
  );

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {petals.map((p, idx) => (
        <div
          key={idx}
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
          className="absolute -top-6 petal-float"
        >
          <svg width={p.size} height={p.size} viewBox="0 0 20 20" fill="none">
            <path
              d="M10 2 C15 6, 16 14, 10 18 C4 14, 5 6, 10 2 Z"
              fill="#E7A6B6"
              fillOpacity="0.45"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 10. PIN LOCK SCREEN (CUSTOM ON-SCREEN KEYPAD ONLY, ZERO <input>)
// ============================================================================
function PinLockScreen({ expectedPin, onUnlock, onAdminUnlock }) {
  const [enteredPin, setEnteredPin] = useState('');
  const [shakeError, setShakeError] = useState(false);

  const handlePinDigit = (digit) => {
    if (enteredPin.length >= 6) return;
    const next = enteredPin + digit;
    setEnteredPin(next);
    setShakeError(false);

    if (next.length === 6) {
      if (next === expectedPin) {
        // Call onUnlock synchronously inside the tap gesture so mobile audio autoplay succeeds
        onUnlock();
      } else {
        setShakeError(true);
        setTimeout(() => {
          setEnteredPin('');
          setShakeError(false);
        }, 550);
      }
    }
  };

  const handleBackspace = () => {
    setEnteredPin((prev) => prev.slice(0, -1));
    setShakeError(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF0F5] via-[#FAF5EE] to-[#F6E6EA] text-[#3A232B] font-body flex flex-col items-center justify-center p-5 relative z-10">
      {/* Discreet Top-Right Gear Icon */}
      <button
        type="button"
        onClick={onAdminUnlock}
        aria-label="Pengaturan Kurator"
        className="fixed top-4 right-4 p-2.5 rounded-full text-[#7A5A65]/40 hover:text-[#7A5A65] hover:bg-[#FFFDF9]/70 transition-all z-30"
      >
        <Settings className="w-4 h-4" />
      </button>

      {/* Outer Botanical Arch & Filigree Framing */}
      <div className="relative w-full max-w-[404px] mx-auto">
        {/* Top-Left Fine-Line Lily Stargazer & Foliage Corner */}
        <svg
          className="absolute -top-9 -left-7 w-40 h-40 text-[#C87A8A] opacity-35 pointer-events-none z-0"
          viewBox="0 0 180 180"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 158 C44 120, 72 88, 106 54"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M46 118 C24 110, 14 94, 24 84 C34 76, 48 96, 46 118 Z"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          <path
            d="M70 92 C88 98, 104 90, 102 76 C98 66, 78 74, 70 92 Z"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 108 50)`}>
              <path
                d="M108 50 C101 36, 102 20, 108 13 C114 20, 115 36, 108 50 Z"
                stroke="currentColor"
                strokeWidth="1.15"
              />
              <path d="M108 46 L108 24" stroke="#B76E79" strokeWidth="0.8" strokeLinecap="round" />
            </g>
          ))}
          <circle cx="108" cy="50" r="2.5" fill="#B76E79" />
          <circle cx="100" cy="42" r="1.3" fill="#B76E79" />
          <circle cx="116" cy="42" r="1.3" fill="#B76E79" />
        </svg>

        {/* Bottom-Right Fine-Line Lily Stargazer & Foliage Corner */}
        <svg
          className="absolute -bottom-9 -right-7 w-40 h-40 text-[#B76E79] opacity-35 pointer-events-none rotate-180 z-0"
          viewBox="0 0 180 180"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 158 C44 120, 72 88, 106 54"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M46 118 C24 110, 14 94, 24 84 C34 76, 48 96, 46 118 Z"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          <path
            d="M70 92 C88 98, 104 90, 102 76 C98 66, 78 74, 70 92 Z"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M108 50 C101 36, 102 20, 108 13 C114 20, 115 36, 108 50 Z"
              transform={`rotate(${deg} 108 50)`}
              stroke="currentColor"
              strokeWidth="1.15"
            />
          ))}
          <circle cx="108" cy="50" r="2.5" fill="#C87A8A" />
        </svg>

        {/* Decorative Heirloom Keepsake Box Card */}
        <div className="relative z-10 w-full bg-[#FFFDF9]/95 border border-[#E6CFD6] rounded-[34px] p-2 shadow-[0_14px_38px_-14px_rgba(92,58,68,0.18)]">
          {/* Inner Delicate Arch & Filigree Frame */}
          <div className="relative border border-[#DFC4CC]/80 rounded-[28px] px-6 py-7 text-center overflow-hidden">
            {/* Subtle Botanical Arch Crest SVG */}
            <svg
              className="w-48 h-12 mx-auto -mt-2 mb-1 text-[#C87A8A]/65 pointer-events-none"
              viewBox="0 0 220 52"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M14 44 C52 10, 168 10, 206 44"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <path
                d="M36 42 C72 18, 148 18, 184 42"
                stroke="#B76E79"
                strokeWidth="0.9"
              />
              <circle cx="110" cy="18" r="2.5" fill="#B76E79" />
              <circle cx="96" cy="20" r="1.5" fill="currentColor" />
              <circle cx="124" cy="20" r="1.5" fill="currentColor" />
            </svg>

            {/* Four Corner Scrapbook Photo-Mounts */}
            <span
              className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-[#C87A8A]/55 rounded-tl-md pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-[#C87A8A]/55 rounded-tr-md pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-[#C87A8A]/55 rounded-bl-md pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-[#C87A8A]/55 rounded-br-md pointer-events-none"
              aria-hidden="true"
            />

            {/* Embossed Wax-Seal Crest */}
            <div className="relative w-13 h-13 rounded-full bg-gradient-to-br from-[#C87A8A] to-[#9E4E5E] p-[3px] shadow-sm mx-auto mb-3">
              <div className="w-full h-full rounded-full border border-dashed border-[#FFFDF9]/75 flex items-center justify-center text-[#FFFDF9]">
                <Lock className="w-4 h-4" />
              </div>
            </div>

            {/* Miniature Vintage Date Stamp Label */}
            <div className="inline-block border border-[#D8B8C0] bg-[#FAF5EE]/90 rounded-full px-3.5 py-0.5 mb-2">
              <p className="font-mono text-[10px] tracking-[0.22em] font-semibold text-[#B76E79]">
                02 . 05 . 2026
              </p>
            </div>

            <h1 className="font-display text-3xl sm:text-[34px] font-semibold text-[#3A232B] leading-tight mb-1">
              Untuk sayangku, Kiran
            </h1>
            <p className="text-xs text-[#7A5A65] mb-5">
              Masukkan 6 digit tanggal spesial kita untuk membuka kotak kenangan
            </p>

            {/* 6 Blooming Rose-Gold Locket PIN Indicators */}
            <div
              className={`flex items-center justify-center gap-3 mb-2 transition-transform ${
                shakeError ? 'translate-x-1' : ''
              }`}
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const filled = idx < enteredPin.length;
                return (
                  <div
                    key={idx}
                    className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all duration-200 ${
                      shakeError
                        ? 'bg-[#FDECEF] border-[#C94A5A]'
                        : filled
                        ? 'bg-[#FFF0F5] border-[#B76E79] scale-110 shadow-[0_2px_8px_rgba(183,110,121,0.28)]'
                        : 'bg-[#FAF5EE] border-[#DEC3CA]'
                    }`}
                  >
                    <span
                      className={`rounded-full transition-all duration-200 ${
                        shakeError
                          ? 'w-2.5 h-2.5 bg-[#C94A5A]'
                          : filled
                          ? 'w-3 h-3 bg-gradient-to-br from-[#C87A8A] to-[#9E4E5E] scale-100'
                          : 'w-1.5 h-1.5 bg-[#D8B8C0]/70 scale-75'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="h-5 mb-3 flex items-center justify-center">
              {shakeError && (
                <p className="text-xs text-[#B83B4E] font-medium">
                  Kode belum tepat, coba ingat kembali tanggal kita
                </p>
              )}
            </div>

            {/* Custom On-Screen Numeric Keypad (Zero Native Keyboard) */}
            <div className="grid grid-cols-3 gap-2.5 max-w-[266px] mx-auto">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handlePinDigit(digit)}
                  className="h-14 rounded-2xl bg-gradient-to-b from-[#FFFDF9] to-[#F9F2E8] hover:from-[#FFF4F8] hover:to-[#FCE7EE] active:scale-95 border border-[#E8D3D9] hover:border-[#C87A8A] shadow-[0_2px_6px_-2px_rgba(58,35,43,0.12)] font-display text-2xl font-semibold text-[#3A232B] transition-all flex items-center justify-center select-none"
                >
                  {digit}
                </button>
              ))}
              <div className="h-14" />
              <button
                type="button"
                onClick={() => handlePinDigit('0')}
                className="h-14 rounded-2xl bg-gradient-to-b from-[#FFFDF9] to-[#F9F2E8] hover:from-[#FFF4F8] hover:to-[#FCE7EE] active:scale-95 border border-[#E8D3D9] hover:border-[#C87A8A] shadow-[0_2px_6px_-2px_rgba(58,35,43,0.12)] font-display text-2xl font-semibold text-[#3A232B] transition-all flex items-center justify-center select-none"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Hapus digit"
                className="h-14 rounded-2xl bg-[#FAF5EE] hover:bg-[#FFF0F5] active:scale-95 border border-[#E8D3D9] hover:border-[#C87A8A] shadow-[0_2px_6px_-2px_rgba(58,35,43,0.08)] text-[#7A5A65] transition-all flex items-center justify-center select-none"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 11. KIRAN'S CHAPTERS (1 THROUGH 6)
// ============================================================================
function ChapterHeaderOrnament({ romanLabel }) {
  return (
    <div className="stagger-item flex flex-col items-center mb-2.5" style={{ animationDelay: '30ms' }}>
      <div className="flex items-center justify-center gap-2.5 text-[#C87A8A]">
        <span className="w-10 h-[1px] bg-gradient-to-r from-transparent to-[#C87A8A]/70" />
        <svg className="w-5 h-5 text-[#B76E79]" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M16 16 C13.5 11, 14 5.5, 16 3.5 C18 5.5, 18.5 11, 16 16 Z"
              transform={`rotate(${deg} 16 16)`}
              stroke="currentColor"
              strokeWidth="1.15"
            />
          ))}
          <circle cx="16" cy="16" r="1.6" fill="currentColor" />
        </svg>
        <span className="w-10 h-[1px] bg-gradient-to-l from-transparent to-[#C87A8A]/70" />
      </div>
      <p className="text-[11px] uppercase tracking-[0.24em] text-[#B76E79] font-semibold mt-1">
        {romanLabel}
      </p>
    </div>
  );
}

function ChapterOneCover({ onStartReading }) {
  const [elapsed, setElapsed] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const startMs = new Date(RELATIONSHIP_START_ISO).getTime();
    const update = () => {
      const diff = Math.max(0, Date.now() - startMs);
      const totalSec = Math.floor(diff / 1000);
      const days = Math.floor(totalSec / 86400);
      const hours = Math.floor((totalSec % 86400) / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;
      setElapsed({ days, hours, minutes, seconds });
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative bg-[#FFFDF9] border border-[#EBD8DD] rounded-[30px] p-6 sm:p-8 shadow-sm overflow-hidden text-center">
      {/* Top-Left Fine-Line Botanical Lily Stargazer Sketch */}
      <svg
        className="absolute -top-3 -left-3 w-36 h-36 text-[#C87A8A] opacity-25 pointer-events-none"
        viewBox="0 0 160 160"
        fill="none"
      >
        <path
          d="M12 140 C38 106, 62 78, 92 48"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M42 104 C22 96, 14 82, 24 72 C34 66, 46 84, 42 104 Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <path
          d="M62 82 C78 88, 92 80, 90 68 C86 58, 68 66, 62 82 Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M96 44 C90 32, 91 18, 96 12 C101 18, 102 32, 96 44 Z"
            transform={`rotate(${deg} 96 44)`}
            stroke="currentColor"
            strokeWidth="1.1"
          />
        ))}
        <circle cx="96" cy="44" r="2.2" fill="currentColor" />
      </svg>

      {/* Bottom-Right Fine-Line Botanical Lily Stargazer Sketch */}
      <svg
        className="absolute -bottom-3 -right-3 w-36 h-36 text-[#B76E79] opacity-25 pointer-events-none rotate-180"
        viewBox="0 0 160 160"
        fill="none"
      >
        <path
          d="M12 140 C38 106, 62 78, 92 48"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M42 104 C22 96, 14 82, 24 72 C34 66, 46 84, 42 104 Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M96 44 C90 32, 91 18, 96 12 C101 18, 102 32, 96 44 Z"
            transform={`rotate(${deg} 96 44)`}
            stroke="currentColor"
            strokeWidth="1.1"
          />
        ))}
      </svg>

      <div className="relative z-10">
        <ChapterHeaderOrnament romanLabel="Bagian I" />

        <span
          className="stagger-item inline-block px-3.5 py-1 rounded-full bg-[#FFF0F5] border border-[#EBD8DD] text-[11px] uppercase tracking-[0.2em] font-semibold text-[#B76E79] mb-3"
          style={{ animationDelay: '85ms' }}
        >
          7+ Months Together
        </span>

        <h1
          className="stagger-item font-display text-4xl sm:text-[42px] font-semibold text-[#3A232B] leading-tight mb-2"
          style={{ animationDelay: '140ms' }}
        >
          Untuk sayangku, Kiran
        </h1>
        <p
          className="stagger-item font-display italic text-lg text-[#7A5A65] mb-6"
          style={{ animationDelay: '195ms' }}
        >
          Kirana Dinda Almira — setiap detik yang tumbuh sejak malam pertama kita
        </p>

        {/* Live Relationship Counter */}
        <div
          className="stagger-item grid grid-cols-4 gap-2.5 max-w-sm mx-auto mb-6"
          style={{ animationDelay: '250ms' }}
        >
          {[
            { label: 'Hari', value: elapsed.days },
            { label: 'Jam', value: String(elapsed.hours).padStart(2, '0') },
            { label: 'Menit', value: String(elapsed.minutes).padStart(2, '0') },
            { label: 'Detik', value: String(elapsed.seconds).padStart(2, '0') },
          ].map((box) => (
            <div
              key={box.label}
              className="bg-[#FAF5EE] border border-[#EBD8DD] rounded-2xl py-3 px-2 shadow-2xs"
            >
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#3A232B]">
                {box.value}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-[#7A5A65] mt-0.5">
                {box.label}
              </div>
            </div>
          ))}
        </div>

        {/* Double-Bordered Vintage Ink Date Stamp */}
        <div
          className="stagger-item inline-block border-2 border-[#C87A8A]/65 rounded-2xl p-1 mb-6 bg-[#FFFDF9]/90"
          style={{ animationDelay: '305ms' }}
        >
          <div className="border border-dashed border-[#B76E79]/75 rounded-xl px-5 py-2.5">
            <p className="font-mono text-xs sm:text-sm tracking-[0.18em] font-semibold text-[#3A232B]">
              02 . 05 . 2026 &nbsp;&bull;&nbsp; 19:06 WIB
            </p>
            <p className="font-hand text-lg text-[#B76E79] mt-0.5">
              Tujuh Bulan Perjalanan Kita
            </p>
          </div>
        </div>

        <div className="stagger-item" style={{ animationDelay: '360ms' }}>
          <button
            type="button"
            onClick={onStartReading}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#B76E79] text-white text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
          >
            <span>Mulai Membuka Halaman</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ChapterTwoBouquet({ bouquet }) {
  const [selectedStemId, setSelectedStemId] = useState(null);

  return (
    <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-[30px] p-5 sm:p-7 shadow-sm">
      <div className="text-center mb-3">
        <ChapterHeaderOrnament romanLabel="Bagian II" />
        <h2
          className="stagger-item font-display text-3xl font-semibold text-[#3A232B]"
          style={{ animationDelay: '90ms' }}
        >
          Buket Bunga untuk Kiran
        </h2>
        <p
          className="stagger-item text-xs text-[#7A5A65] mt-1"
          style={{ animationDelay: '150ms' }}
        >
          Setiap tangkai dirangkai dengan makna yang tersimpan khusus untukmu
        </p>
      </div>

      <div className="stagger-item" style={{ animationDelay: '210ms' }}>
        <BouquetInteractiveCanvas
          bouquet={bouquet}
          selectedStemId={selectedStemId}
          onSelectStem={setSelectedStemId}
        />
      </div>
    </div>
  );
}

function ChapterThreeWhatsApp({ waStats, highlights }) {
  const hasStats = Boolean(waStats && waStats.totalMessages > 0);
  const hasHighlights = Array.isArray(highlights) && highlights.length > 0;

  return (
    <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-[30px] p-5 sm:p-7 shadow-sm space-y-5">
      <div className="text-center">
        <ChapterHeaderOrnament romanLabel="Bagian III" />
        <h2
          className="stagger-item font-display text-3xl font-semibold text-[#3A232B]"
          style={{ animationDelay: '90ms' }}
        >
          Kilas Balik Chat WhatsApp
        </h2>
        {waStats?.lastUpdated && (
          <p
            className="stagger-item inline-block mt-2 px-3.5 py-1 rounded-full bg-[#FAF5EE] border border-[#EBD8DD] text-[11px] text-[#7A5A65]"
            style={{ animationDelay: '145ms' }}
          >
            Data chat terakhir diperbarui: {waStats.lastUpdated}
          </p>
        )}
      </div>

      {!hasStats && !hasHighlights ? (
        <div
          className="stagger-item bg-[#FAF5EE] border border-[#EBD8DD] rounded-2xl p-8 text-center"
          style={{ animationDelay: '180ms' }}
        >
          <p className="font-display italic text-lg text-[#7A5A65]">
            Belum ada momen tertulis di halaman ini
          </p>
        </div>
      ) : (
        <>
          {hasStats && (
            <div
              className="stagger-item border-2 border-[#DFC4CC] rounded-[24px] p-1 bg-[#FAF5EE]"
              style={{ animationDelay: '180ms' }}
            >
              <div className="border border-dashed border-[#C87A8A]/65 rounded-[19px] p-4 space-y-4">
                <div className="text-center border-b border-[#EBD8DD] pb-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B76E79] font-semibold">
                    Ringkasan Arsip Percakapan
                  </p>
                </div>

                {/* Arkan vs Kiran Percentage Bar */}
                <div>
                  <div className="flex justify-between text-xs font-semibold text-[#3A232B] mb-1.5">
                    <span>Arkan ({waStats.arkanPct}%)</span>
                    <span>Kiran ({waStats.kiranPct}%)</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#EBD8DD] overflow-hidden flex">
                    <div
                      style={{ width: `${waStats.arkanPct}%` }}
                      className="bg-[#B76E79] h-full transition-all"
                    />
                    <div
                      style={{ width: `${waStats.kiranPct}%` }}
                      className="bg-[#D8A4B0] h-full transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-xl p-2.5">
                    <p className="font-display text-xl font-bold text-[#3A232B]">
                      {waStats.totalMessages.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[11px] text-[#7A5A65]">Total Pesan</p>
                  </div>
                  <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-xl p-2.5">
                    <p className="font-display text-xl font-bold text-[#3A232B]">
                      {waStats.activeDays || 0}
                    </p>
                    <p className="text-[11px] text-[#7A5A65]">Hari Mengobrol</p>
                  </div>
                  <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-xl p-2.5">
                    <p className="font-display text-base font-bold text-[#3A232B] leading-tight pt-1">
                      {waStats.peakHour}
                    </p>
                    <p className="text-[11px] text-[#7A5A65] mt-0.5">Jam Paling Aktif</p>
                  </div>
                </div>

                {Array.isArray(waStats.topWords) && waStats.topWords.length > 0 && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-[#7A5A65] mb-2">
                      Kata yang Paling Sering Muncul
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {waStats.topWords.map((item) => (
                        <span
                          key={item.word}
                          className="px-3 py-1 rounded-full bg-[#FFFDF9] border border-[#EBD8DD] text-xs text-[#3A232B]"
                        >
                          {item.word} <span className="text-[#B76E79] font-semibold">({item.count})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {Array.isArray(waStats.topEmojis) && waStats.topEmojis.length > 0 && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-[#7A5A65] mb-2">
                      Emoji Favorit di Chat Kita
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {waStats.topEmojis.map((item) => (
                        <span
                          key={item.emoji}
                          className="px-3 py-1 rounded-full bg-[#FFFDF9] border border-[#EBD8DD] text-xs text-[#3A232B]"
                        >
                          {item.emoji} {item.count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pinned Chat Bubbles with Handwritten Sticky-Note Captions & Washi Tape */}
          {hasHighlights && (
            <div className="space-y-4">
              <p
                className="stagger-item text-[11px] uppercase tracking-wider font-semibold text-[#B76E79]"
                style={{ animationDelay: '235ms' }}
              >
                Potongan Chat yang Selalu Disimpan
              </p>
              {highlights.map((item, idx) => {
                const isKiran = item.sender === 'Kiran';
                return (
                  <div
                    key={item.id}
                    style={{ animationDelay: `${275 + Math.min(idx, 10) * 55}ms` }}
                    className={`stagger-item flex flex-col ${isKiran ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 border shadow-[0_6px_18px_-10px_rgba(58,35,43,0.22)] ${
                        isKiran
                          ? 'bg-[#FFF0F5] border-[#E8CED6] rounded-tl-sm'
                          : 'bg-[#FAF5EE] border-[#E4D2C2] rounded-tr-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span className="text-[11px] font-semibold text-[#B76E79]">
                          {item.sender}
                        </span>
                        <span className="text-[10px] text-[#7A5A65]">
                          {item.dateStr} {item.timeStr}
                        </span>
                      </div>
                      <p className="text-sm text-[#3A232B] leading-relaxed whitespace-pre-line">
                        {item.text}
                      </p>
                    </div>
                    {item.contextNote && item.contextNote.trim().length > 0 && (
                      <div className="relative -mt-2 mx-4 bg-[#FFFDF9] border border-[#DFCBB8] px-3.5 py-1.5 rounded-lg shadow-xs -rotate-1">
                        <span
                          className="w-10 h-2.5 bg-[#D8C3A5]/65 border-x border-[#C5AE90]/50 block mx-auto -mt-3 mb-0.5 rotate-2"
                          aria-hidden="true"
                        />
                        <p className="font-hand text-base text-[#3A232B] leading-snug">
                          {item.contextNote}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ChapterFourPolaroids({ photos }) {
  const hasPhotos = Array.isArray(photos) && photos.length > 0;

  return (
    <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-[30px] p-5 sm:p-7 shadow-sm">
      <div className="text-center mb-5">
        <ChapterHeaderOrnament romanLabel="Bagian IV" />
        <h2
          className="stagger-item font-display text-3xl font-semibold text-[#3A232B]"
          style={{ animationDelay: '90ms' }}
        >
          Galeri Foto Polaroid
        </h2>
        <p
          className="stagger-item text-xs text-[#7A5A65] mt-1"
          style={{ animationDelay: '145ms' }}
        >
          Bingkai kecil dari hari-hari yang ingin terus dikenang
        </p>
      </div>

      {!hasPhotos ? (
        <div
          className="stagger-item bg-[#FAF5EE] border border-[#EBD8DD] rounded-2xl p-8 text-center"
          style={{ animationDelay: '190ms' }}
        >
          <p className="font-display italic text-lg text-[#7A5A65]">
            Belum ada momen tertulis di halaman ini
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
          {photos.map((photo, idx) => {
            const tiltClass = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';
            return (
              <div
                key={photo.id}
                style={{ animationDelay: `${190 + Math.min(idx, 10) * 60}ms` }}
                className={`stagger-item relative bg-gradient-to-b from-[#FFFDF9] to-[#FAF5EE] border border-[#E2D2D7] p-3.5 pb-4 rounded-xl shadow-[0_12px_28px_-14px_rgba(58,35,43,0.28)] transition-transform hover:rotate-0 ${tiltClass}`}
              >
                {/* Translucent Washi Tape Strip */}
                <div
                  className="w-20 h-5 bg-[#EBD0D7]/75 border-x border-[#D8B8C0]/55 mx-auto -mt-5 mb-2 rotate-1"
                  aria-hidden="true"
                />
                {/* Photo Frame with Vintage Kraft Photo-Corner Mounts */}
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-[#FAF5EE] border border-[#E6D9D0]">
                  <img
                    src={photo.image_url}
                    alt={photo.title || 'Kenangan bersama Kiran'}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <span
                    className="absolute top-0 left-0 w-4 h-4 bg-[#D8C3A5]/85 border-b border-r border-[#B89F7D]"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
                    aria-hidden="true"
                  />
                  <span
                    className="absolute top-0 right-0 w-4 h-4 bg-[#D8C3A5]/85 border-b border-l border-[#B89F7D]"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
                    aria-hidden="true"
                  />
                  <span
                    className="absolute bottom-0 left-0 w-4 h-4 bg-[#D8C3A5]/85 border-t border-r border-[#B89F7D]"
                    style={{ clipPath: 'polygon(0 0, 0 100%, 100% 100%)' }}
                    aria-hidden="true"
                  />
                  <span
                    className="absolute bottom-0 right-0 w-4 h-4 bg-[#D8C3A5]/85 border-t border-l border-[#B89F7D]"
                    style={{ clipPath: 'polygon(100% 0, 0 100%, 100% 100%)' }}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-3 px-1">
                  {photo.memory_date && (
                    <p className="font-hand text-base text-[#B76E79]">{photo.memory_date}</p>
                  )}
                  {photo.title && (
                    <h3 className="font-display text-xl font-semibold text-[#3A232B]">
                      {photo.title}
                    </h3>
                  )}
                  {photo.caption && (
                    <p className="text-xs text-[#7A5A65] mt-1 leading-relaxed">
                      {photo.caption}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ChapterFiveLettersAndVouchers({ settings, onClaimVoucher }) {
  const [letterOpen, setLetterOpen] = useState(false);
  const [openEnvelopeId, setOpenEnvelopeId] = useState(null);

  const hasLetter = Boolean(settings.love_letter && settings.love_letter.trim().length > 0);
  const openWhenList = Array.isArray(settings.open_when_notes) ? settings.open_when_notes : [];
  const vouchers = Array.isArray(settings.date_vouchers) ? settings.date_vouchers : [];

  const isEmptyAll = !hasLetter && openWhenList.length === 0 && vouchers.length === 0;

  return (
    <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-[30px] p-5 sm:p-7 shadow-sm space-y-6">
      <div className="text-center">
        <ChapterHeaderOrnament romanLabel="Bagian V" />
        <h2
          className="stagger-item font-display text-3xl font-semibold text-[#3A232B]"
          style={{ animationDelay: '90ms' }}
        >
          Surat Cinta &amp; Voucher Kencan
        </h2>
      </div>

      {isEmptyAll ? (
        <div
          className="stagger-item bg-[#FAF5EE] border border-[#EBD8DD] rounded-2xl p-8 text-center"
          style={{ animationDelay: '160ms' }}
        >
          <p className="font-display italic text-lg text-[#7A5A65]">
            Belum ada momen tertulis di halaman ini
          </p>
        </div>
      ) : (
        <>
          {/* Embossed Wax-Sealed Love Letter Envelope */}
          {hasLetter && (
            <div
              className="stagger-item relative bg-[#FAF5EE] border border-[#E5D5C5] rounded-2xl p-5 overflow-hidden"
              style={{ animationDelay: '160ms' }}
            >
              {/* Subtle Envelope Flap Line Details */}
              <svg
                className="absolute inset-x-0 top-0 w-full h-16 text-[#D8C3A5]/65 pointer-events-none"
                viewBox="0 0 360 64"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                <path d="M0 0 L180 54 L360 0" stroke="currentColor" strokeWidth="1.2" />
                <path
                  d="M12 0 L180 48 L348 0"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  strokeDasharray="3 3"
                />
              </svg>

              {!letterOpen ? (
                <div className="relative z-10 text-center pt-5 pb-3">
                  <p className="font-display italic text-lg text-[#3A232B] mb-4">
                    Sepucuk surat tertutup rapat untuk Kirana Dinda Almira
                  </p>
                  <button
                    type="button"
                    onClick={() => setLetterOpen(true)}
                    className="mx-auto w-21 h-21 rounded-full bg-gradient-to-br from-[#A92F41] to-[#831E2D] text-[#FFFDF9] shadow-[0_8px_20px_-6px_rgba(131,30,45,0.55)] p-1.5 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                  >
                    <span className="w-full h-full rounded-full border-2 border-dashed border-[#F7D7DC]/75 flex flex-col items-center justify-center">
                      <Heart className="w-5 h-5 fill-current" />
                      <span className="text-[9px] uppercase tracking-[0.18em] mt-0.5 font-semibold">
                        Buka Segel
                      </span>
                    </span>
                  </button>
                </div>
              ) : (
                <div className="relative z-10 bg-[#FFFDF9] border border-[#EBD8DD] rounded-xl p-5 shadow-2xs mt-2">
                  <div className="flex items-center justify-between border-b border-[#F1E4E8] pb-3 mb-4">
                    <span className="font-hand text-xl text-[#B76E79]">Untuk Kiran,</span>
                    <button
                      type="button"
                      onClick={() => setLetterOpen(false)}
                      className="text-xs text-[#7A5A65] hover:text-[#3A232B]"
                    >
                      Lipat Surat
                    </button>
                  </div>
                  <p className="text-sm text-[#3A232B] leading-relaxed whitespace-pre-line">
                    {settings.love_letter}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Buka Saat... Envelopes with Diagonal Ribbon Corner Trim */}
          {openWhenList.length > 0 && (
            <div className="stagger-item space-y-2.5" style={{ animationDelay: '220ms' }}>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#B76E79]">
                Amplop &ldquo;Buka Saat...&rdquo;
              </p>
              {openWhenList.map((env) => {
                const isOpen = openEnvelopeId === env.id;
                return (
                  <div
                    key={env.id}
                    className="relative bg-[#FAF5EE] border border-[#E5D5C5] rounded-2xl overflow-hidden"
                  >
                    {/* Diagonal Ribbon Corner Trim */}
                    <span
                      className="absolute top-0 right-0 w-9 h-9 bg-gradient-to-bl from-[#C87A8A]/45 to-transparent pointer-events-none"
                      style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
                      aria-hidden="true"
                    />
                    <span
                      className="absolute top-0 right-0 w-9 h-9 border-b border-l border-[#B76E79]/40 pointer-events-none"
                      style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
                      aria-hidden="true"
                    />

                    <button
                      type="button"
                      onClick={() => setOpenEnvelopeId(isOpen ? null : env.id)}
                      className="w-full px-4 py-3.5 pr-9 flex items-center justify-between text-left"
                    >
                      <span className="font-display text-lg font-semibold text-[#3A232B]">
                        {env.condition}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#B76E79]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#B76E79]" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-[#ECE0D4] bg-[#FFFDF9]">
                        <p className="text-sm text-[#3A232B] leading-relaxed whitespace-pre-line">
                          {env.message}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Redeemable Date Vouchers with Perforated Ticket Notches & APPROVED Stamp */}
          {vouchers.length > 0 && (
            <div className="stagger-item space-y-3" style={{ animationDelay: '280ms' }}>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#B76E79]">
                Voucher Kencan Khusus Kiran
              </p>
              {vouchers.map((voucher) => {
                const isClaimed = Boolean(voucher.claimedAt);
                return (
                  <div
                    key={voucher.id}
                    className="relative border-2 border-dashed border-[#D8B4BE] bg-[#FFF0F5]/65 rounded-2xl p-4 flex items-center justify-between gap-3 overflow-hidden"
                  >
                    {/* Left & Right Ticket Cutout Notches */}
                    <span
                      className="w-4 h-4 rounded-full bg-[#FFFDF9] border border-[#EBD8DD] absolute -left-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <span
                      className="w-4 h-4 rounded-full bg-[#FFFDF9] border border-[#EBD8DD] absolute -right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />

                    <div className="pl-1.5">
                      <h4 className="font-display text-xl font-semibold text-[#3A232B]">
                        {voucher.title}
                      </h4>
                      {voucher.description && (
                        <p className="text-xs text-[#7A5A65] mt-0.5">{voucher.description}</p>
                      )}
                      {isClaimed && (
                        <p className="text-[11px] text-[#5C7A5F] font-medium mt-1.5">
                          Digunakan pada {voucher.claimedAt}
                        </p>
                      )}
                    </div>

                    {isClaimed ? (
                      <div className="shrink-0 mr-1.5 -rotate-6 border-2 border-[#6E8F71] rounded-lg px-2.5 py-1 bg-[#F3F8F4]/90">
                        <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#4E6E51]">
                          APPROVED
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onClaimVoucher(voucher.id)}
                        className="shrink-0 mr-1 px-4 py-2 rounded-full text-xs font-semibold bg-[#B76E79] text-white hover:opacity-95 active:scale-95 transition-all"
                      >
                        Gunakan Voucher
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ChapterSixCapsule({ capsuleMessage, adminBypass, onToggleAdminBypass }) {
  const [tapCount, setTapCount] = useState(0);
  const [remaining, setRemaining] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, unlocked: false });

  useEffect(() => {
    const targetMs = new Date(CAPSULE_UNLOCK_ISO).getTime();
    const tick = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0, unlocked: true });
      } else {
        const totalSec = Math.floor(diff / 1000);
        setRemaining({
          days: Math.floor(totalSec / 86400),
          hours: Math.floor((totalSec % 86400) / 3600),
          minutes: Math.floor((totalSec % 3600) / 60),
          seconds: totalSec % 60,
          unlocked: false,
        });
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const handlePadlockTap = () => {
    const next = tapCount + 1;
    if (next >= 5) {
      setTapCount(0);
      onToggleAdminBypass();
    } else {
      setTapCount(next);
    }
  };

  const isUnlocked = remaining.unlocked || adminBypass;
  const hasMessage = Boolean(capsuleMessage && capsuleMessage.trim().length > 0);

  return (
    <div className="relative bg-[#FFFDF9] border border-[#EBD8DD] rounded-[30px] p-6 sm:p-8 shadow-sm text-center overflow-hidden">
      {/* Top-Left Fine-Line Celestial Star & Lily Stargazer Corner Filigree */}
      <svg
        className="absolute -top-2 -left-2 w-28 h-28 text-[#C87A8A] opacity-30 pointer-events-none"
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
      >
        <path d="M12 96 C32 72, 52 54, 74 34" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M76 32 C72 22, 73 12, 76 8 C79 12, 80 22, 76 32 Z"
            transform={`rotate(${deg} 76 32)`}
            stroke="currentColor"
            strokeWidth="1"
          />
        ))}
        {/* 4-Point Celestial Star */}
        <path
          d="M28 24 L30.5 31.5 L38 34 L30.5 36.5 L28 44 L25.5 36.5 L18 34 L25.5 31.5 Z"
          stroke="#B76E79"
          strokeWidth="1"
        />
        <circle cx="48" cy="18" r="1.4" fill="#B76E79" />
      </svg>

      {/* Bottom-Right Fine-Line Celestial Star & Lily Stargazer Corner Filigree */}
      <svg
        className="absolute -bottom-2 -right-2 w-28 h-28 text-[#B76E79] opacity-30 pointer-events-none rotate-180"
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
      >
        <path d="M12 96 C32 72, 52 54, 74 34" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M76 32 C72 22, 73 12, 76 8 C79 12, 80 22, 76 32 Z"
            transform={`rotate(${deg} 76 32)`}
            stroke="currentColor"
            strokeWidth="1"
          />
        ))}
        <path
          d="M28 24 L30.5 31.5 L38 34 L30.5 36.5 L28 44 L25.5 36.5 L18 34 L25.5 31.5 Z"
          stroke="#C87A8A"
          strokeWidth="1"
        />
      </svg>

      <div className="relative z-10">
        <ChapterHeaderOrnament romanLabel="Bagian VI" />
        <h2
          className="stagger-item font-display text-3xl font-semibold text-[#3A232B] mb-2"
          style={{ animationDelay: '90ms' }}
        >
          Kapsul Tahun Baru 2027
        </h2>

        {!isUnlocked ? (
          <div
            className="stagger-item mt-4 border border-[#DFC4CC] bg-[#FAF5EE] rounded-2xl p-6"
            style={{ animationDelay: '165ms' }}
          >
            <button
              type="button"
              onClick={handlePadlockTap}
              aria-label="Gembok Kapsul Tahun Baru"
              className="w-14 h-14 rounded-full bg-[#FFF0F5] border border-[#EBD8DD] flex items-center justify-center mx-auto mb-4 text-[#B76E79] active:scale-95 transition-transform shadow-2xs"
            >
              <Lock className="w-6 h-6" />
            </button>

            <p className="text-xs text-[#7A5A65] mb-4">
              Terkunci rapat hingga 31 Desember 2026 pukul 00:00 WIB
            </p>

            <div className="grid grid-cols-4 gap-2 max-w-xs mx-auto">
              {[
                { label: 'Hari', val: remaining.days },
                { label: 'Jam', val: String(remaining.hours).padStart(2, '0') },
                { label: 'Menit', val: String(remaining.minutes).padStart(2, '0') },
                { label: 'Detik', val: String(remaining.seconds).padStart(2, '0') },
              ].map((item) => (
                <div key={item.label} className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-xl py-2.5">
                  <div className="font-display text-2xl font-bold text-[#3A232B]">{item.val}</div>
                  <div className="text-[10px] uppercase tracking-wider text-[#7A5A65]">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div
            className="stagger-item mt-4 bg-[#FAF5EE] border border-[#EBD8DD] rounded-2xl p-6 text-left"
            style={{ animationDelay: '165ms' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B76E79]">
                <Unlock className="w-4 h-4" />
                Kapsul Terbuka
              </span>
              {adminBypass && !remaining.unlocked && (
                <button
                  type="button"
                  onClick={onToggleAdminBypass}
                  className="text-[11px] text-[#7A5A65] underline"
                >
                  Kunci Kembali
                </button>
              )}
            </div>
            {hasMessage ? (
              <p className="text-sm text-[#3A232B] leading-relaxed whitespace-pre-line">
                {capsuleMessage}
              </p>
            ) : (
              <p className="font-display italic text-lg text-[#7A5A65] text-center py-4">
                Belum ada momen tertulis di halaman ini
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 12. KIRAN READER SHELL (UNHURRIED PAGINATION + PILL BAR + BGM CONTROL)
// ============================================================================
function KiranAppView({
  settings,
  photos,
  highlights,
  activeChapter,
  onChangeChapter,
  isPlayingBgm,
  onToggleBgm,
  onAdminUnlock,
  isAdminAuthenticated,
  onBackToAdmin,
  onClaimVoucher,
  adminCapsuleBypass,
  onToggleAdminBypass,
}) {
  const pillContainerRef = useRef(null);
  const prevChapterRef = useRef(activeChapter);
  const [turnDirection, setTurnDirection] = useState('next');

  if (prevChapterRef.current !== activeChapter) {
    const nextDir = activeChapter >= prevChapterRef.current ? 'next' : 'prev';
    if (turnDirection !== nextDir) {
      setTurnDirection(nextDir);
    }
    prevChapterRef.current = activeChapter;
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeChapter]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF0F5] via-[#FAF5EE] to-[#F6E6EA] text-[#3A232B] font-body pb-24 relative z-10">
      {/* Top Bar: Audio Toggle + Discreet Gear Icon */}
      <header className="sticky top-0 z-30 bg-[#FFF0F5]/85 backdrop-blur-md border-b border-[#EBD8DD]/80">
        <div className="max-w-[440px] mx-auto px-4 py-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={onToggleBgm}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FFFDF9] border border-[#EBD8DD] text-xs font-medium text-[#3A232B] shadow-2xs"
          >
            {isPlayingBgm ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#B76E79]" />
                <span>Musik Aktif</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#7A5A65]" />
                <span>Putar Musik</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            {isAdminAuthenticated && (
              <button
                type="button"
                onClick={onBackToAdmin}
                className="px-3 py-1 rounded-full bg-[#3A232B] text-[#FFFDF9] text-[11px] font-medium"
              >
                Kembali ke Studio
              </button>
            )}
            <button
              type="button"
              onClick={onAdminUnlock}
              aria-label="Pengaturan Kurator"
              className="p-2 rounded-full text-[#7A5A65]/40 hover:text-[#7A5A65] hover:bg-[#FFFDF9]/70 transition-all"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Scrollable Chapter Pill Bar */}
        <div
          ref={pillContainerRef}
          className="max-w-[440px] mx-auto px-4 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {CHAPTERS.map((ch) => {
            const active = ch.id === activeChapter;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onChangeChapter(ch.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#B76E79] text-white shadow-2xs'
                    : 'bg-[#FFFDF9]/85 text-[#7A5A65] border border-[#EBD8DD] hover:text-[#3A232B]'
                }`}
              >
                {ch.id}. {ch.short}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Centered Editorial Column with Smooth Page-Turn Transition */}
      <main className="max-w-[440px] mx-auto px-4 pt-5">
        <div
          key={activeChapter}
          className={turnDirection === 'prev' ? 'chapter-page-prev' : 'chapter-page-next'}
        >
          {activeChapter === 1 && (
            <ChapterOneCover onStartReading={() => onChangeChapter(2)} />
          )}
          {activeChapter === 2 && (
            <ChapterTwoBouquet bouquet={settings.flower_bouquet} />
          )}
          {activeChapter === 3 && (
            <ChapterThreeWhatsApp waStats={settings.wa_stats} highlights={highlights} />
          )}
          {activeChapter === 4 && <ChapterFourPolaroids photos={photos} />}
          {activeChapter === 5 && (
            <ChapterFiveLettersAndVouchers
              settings={settings}
              onClaimVoucher={onClaimVoucher}
            />
          )}
          {activeChapter === 6 && (
            <ChapterSixCapsule
              capsuleMessage={settings.capsule_message}
              adminBypass={adminCapsuleBypass}
              onToggleAdminBypass={onToggleAdminBypass}
            />
          )}
        </div>
      </main>

      {/* Explicit Unhurried Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-md border-t border-[#EBD8DD]">
        <div className="max-w-[440px] mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={activeChapter <= 1}
            onClick={() => onChangeChapter(Math.max(1, activeChapter - 1))}
            className={`flex-1 py-2.5 px-4 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeChapter <= 1
                ? 'border-[#EFE4E7] text-[#C4AEB5] cursor-not-allowed'
                : 'border-[#EBD8DD] bg-[#FAF5EE] text-[#3A232B] hover:bg-[#FFF0F5]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Sebelumnya</span>
          </button>

          <span className="text-xs font-medium text-[#7A5A65] px-2">
            {activeChapter} / {CHAPTERS.length}
          </span>

          <button
            type="button"
            disabled={activeChapter >= CHAPTERS.length}
            onClick={() => onChangeChapter(Math.min(CHAPTERS.length, activeChapter + 1))}
            className={`flex-1 py-2.5 px-4 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeChapter >= CHAPTERS.length
                ? 'bg-[#EBD8DD] text-white cursor-not-allowed'
                : 'bg-[#B76E79] text-white shadow-2xs hover:opacity-95'
            }`}
          >
            <span>Selanjutnya</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>
    </div>
  );
}

// ============================================================================
// 13. ADMIN LOGIN & ADMIN STUDIO (PHOTOS, LIVE BOUQUET, WA PARSER, LETTERS/BGM)
// ============================================================================
function AdminLoginScreen({ expectedPassword, onSuccess, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password.trim() === expectedPassword) {
      setError('');
      onSuccess();
    } else {
      setError('Kata sandi kurator tidak sesuai.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-[#3A232B] font-body flex items-center justify-center p-5 relative z-10">
      <div className="w-full max-w-sm bg-[#FFFDF9] border border-[#EBD8DD] rounded-3xl p-6 shadow-sm">
        <p className="text-[11px] uppercase tracking-widest text-[#B76E79] font-semibold mb-1">
          Akses Kurator
        </p>
        <h1 className="font-display text-2xl font-semibold text-[#3A232B] mb-1">
          Studio Kenangan Arkan
        </h1>
        <p className="text-xs text-[#7A5A65] mb-5">
          Masuk untuk mengelola foto, rangkaian bunga, chat WhatsApp, dan surat untuk Kiran.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3A232B] mb-1">
              Kata Sandi Kurator
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan sandi"
              className="w-full px-4 py-3 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-sm focus:outline-none focus:border-[#B76E79]"
            />
          </div>

          {error && <p className="text-xs text-[#B83B4E] font-medium">{error}</p>}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 px-4 rounded-full border border-[#EBD8DD] text-xs font-semibold text-[#7A5A65]"
            >
              Kembali
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-full bg-[#B76E79] text-white text-xs font-semibold"
            >
              Masuk Studio
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AdminPhotosTab({ photos, onAddPhoto, onDeletePhoto, statusMsg }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isObjectUrlPreview, setIsObjectUrlPreview] = useState(false);
  const [title, setTitle] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [caption, setCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const clearPreview = useCallback(() => {
    if (previewUrl && isObjectUrlPreview) {
      try {
        URL.revokeObjectURL(previewUrl);
      } catch (_) {}
    }
    setPreviewUrl('');
    setIsObjectUrlPreview(false);
  }, [previewUrl, isObjectUrlPreview]);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;

    setErrorMsg('');
    clearPreview();
    setFile(selected);

    try {
      const objUrl = URL.createObjectURL(selected);
      setPreviewUrl(objUrl);
      setIsObjectUrlPreview(true);
    } catch (_) {
      try {
        const reader = new FileReader();
        reader.onload = () => {
          setPreviewUrl(String(reader.result || ''));
          setIsObjectUrlPreview(false);
        };
        reader.onerror = () => {
          setErrorMsg('Pratinjau gambar tidak dapat ditampilkan, namun foto tetap siap diunggah.');
        };
        reader.readAsDataURL(selected);
      } catch (err) {
        setErrorMsg(err?.message || 'Gagal membaca file foto yang dipilih.');
      }
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file || isUploading) return;
    setIsUploading(true);
    setErrorMsg('');
    try {
      await onAddPhoto({ file, title, memoryDate, caption });
      clearPreview();
      setFile(null);
      setTitle('');
      setMemoryDate('');
      setCaption('');
    } catch (err) {
      setErrorMsg(
        err?.message || 'Gagal mengunggah foto ke penyimpanan atau database. Silakan coba lagi.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const formattedFileSize = useMemo(() => {
    if (!file || typeof file.size !== 'number') return '';
    if (file.size < 1024 * 1024) {
      return `${Math.max(1, Math.round(file.size / 1024))} KB`;
    }
    return `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
  }, [file]);

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleUploadSubmit}
        className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-4"
      >
        <h3 className="font-display text-xl font-semibold text-[#3A232B]">
          Tambah Foto Polaroid Baru
        </h3>

        <label className="block border-2 border-dashed border-[#DFC6CE] bg-[#FAF5EE] rounded-2xl p-4 text-center cursor-pointer hover:bg-[#FFF0F5]/60 transition-colors">
          <Upload className="w-5 h-5 text-[#B76E79] mx-auto mb-1" />
          <span className="text-xs font-semibold text-[#3A232B] block">
            {file
              ? `Foto terpilih: ${file.name} (${formattedFileSize})`
              : 'Pilih foto kenangan dari perangkat'}
          </span>
          <span className="text-[11px] text-[#7A5A65]">
            Otomatis dikompresi maksimal 1400px agar ringan di ponsel Kiran
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {/* Instant Polaroid Preview Before Upload */}
        {previewUrl && (
          <div className="max-w-[230px] mx-auto bg-[#FFFDF9] border border-[#E5D7DC] p-2.5 pb-3 rounded-xl shadow-sm">
            <div className="aspect-[4/5] rounded-lg overflow-hidden bg-[#FAF5EE]">
              <img src={previewUrl} alt="Pratinjau Polaroid" className="w-full h-full object-cover" />
            </div>
            <p className="font-hand text-base text-[#B76E79] mt-2">
              {memoryDate || 'Tanggal kenangan'}
            </p>
            <p className="font-display text-lg font-semibold text-[#3A232B]">
              {title || 'Judul Momen'}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#3A232B] mb-1">Judul Foto</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Malam Pertama Kita"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3A232B] mb-1">Tanggal Momen</label>
            <input
              type="text"
              value={memoryDate}
              onChange={(e) => setMemoryDate(e.target.value)}
              placeholder="Contoh: 02 Mei 2026"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3A232B] mb-1">Cerita Singkat</label>
          <textarea
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Catatan manis di bawah foto Polaroid..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={!file || isUploading}
          className="w-full py-3 rounded-full bg-[#B76E79] text-white text-xs font-semibold disabled:opacity-50"
        >
          {isUploading ? 'Mengunggah Foto...' : 'Simpan Foto ke Galeri'}
        </button>

        {errorMsg && (
          <p className="text-xs text-[#B83B4E] font-medium text-center bg-[#FFF0F5] border border-[#E8C5CE] rounded-xl py-2 px-3">
            {errorMsg}
          </p>
        )}

        {statusMsg && !errorMsg && (
          <p className="text-xs text-[#6E8F71] font-medium text-center">{statusMsg}</p>
        )}
      </form>

      {/* Grid of Uploaded Photos with Delete */}
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5">
        <h3 className="font-display text-xl font-semibold text-[#3A232B] mb-3">
          Foto Tersimpan ({photos.length})
        </h3>
        {photos.length === 0 ? (
          <p className="text-xs text-[#7A5A65]">Belum ada foto yang diunggah.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="border border-[#EBD8DD] rounded-xl p-2 bg-[#FAF5EE] flex flex-col justify-between"
              >
                <div className="aspect-square rounded-lg overflow-hidden mb-2">
                  <img
                    src={photo.image_url}
                    alt={photo.title || 'Foto'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-semibold text-[#3A232B] truncate">
                  {photo.title || 'Tanpa Judul'}
                </p>
                <button
                  type="button"
                  onClick={() => onDeletePhoto(photo.id)}
                  className="mt-2 w-full py-1.5 rounded-lg bg-[#FFF0F5] text-[#B83B4E] text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AdminBouquetTab({ bouquet, onSaveBouquet }) {
  const [draft, setDraft] = useState(() => ({
    wrappingColor: bouquet?.wrappingColor || '#DFC7AC',
    ribbonColor: bouquet?.ribbonColor || '#B76E79',
    hangTag: bouquet?.hangTag ?? 'Untuk Kiran',
    stems: Array.isArray(bouquet?.stems) ? bouquet.stems : DEFAULT_SETTINGS.flower_bouquet.stems,
  }));
  const [previewSelectedStemId, setPreviewSelectedStemId] = useState(null);
  const [savedNotice, setSavedNotice] = useState('');

  const handleAddFlower = (flowerId) => {
    const newStem = {
      id: `stem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      flowerId,
      isCenterpiece: flowerId === 'lily-stargazer' && draft.stems.length === 0,
      personalNote: '',
    };
    setDraft((prev) => ({ ...prev, stems: [...prev.stems, newStem] }));
    setPreviewSelectedStemId(newStem.id);
  };

  const handleRemoveStem = (id) => {
    setDraft((prev) => ({
      ...prev,
      stems: prev.stems.filter((s) => s.id !== id),
    }));
    if (previewSelectedStemId === id) setPreviewSelectedStemId(null);
  };

  const handleSetCenterpiece = (id) => {
    setDraft((prev) => ({
      ...prev,
      stems: prev.stems.map((s) => ({ ...s, isCenterpiece: s.id === id })),
    }));
  };

  const handleNoteChange = (id, text) => {
    setDraft((prev) => ({
      ...prev,
      stems: prev.stems.map((s) => (s.id === id ? { ...s, personalNote: text } : s)),
    }));
  };

  const handleSave = async () => {
    await onSaveBouquet(draft);
    setSavedNotice('Rangkaian buket berhasil disimpan.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Real-Time Live Bouquet Preview (Sticky on Mobile & Desktop) */}
      <div className="lg:col-span-5 lg:sticky lg:top-20 bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#B76E79]">
            Pratinjau Langsung Buket
          </span>
          <span className="text-[11px] text-[#7A5A65]">{draft.stems.length} Tangkai</span>
        </div>

        <BouquetInteractiveCanvas
          bouquet={draft}
          selectedStemId={previewSelectedStemId}
          onSelectStem={setPreviewSelectedStemId}
          isAdminPreview
        />
      </div>

      {/* Interactive Flower Controls */}
      <div className="lg:col-span-7 space-y-5">
        {/* Wrapping, Ribbon & Hang-Tag */}
        <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-4 space-y-4">
          <h3 className="font-display text-xl font-semibold text-[#3A232B]">
            Kertas Pembungkus, Pita &amp; Kartu Tag
          </h3>

          <div>
            <p className="text-xs font-semibold text-[#3A232B] mb-2">Warna Kertas Florist</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WRAPPING_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, wrappingColor: w.color }))}
                  className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                    draft.wrappingColor === w.color
                      ? 'border-[#B76E79] bg-[#FFF0F5]'
                      : 'border-[#EBD8DD] bg-[#FAF5EE]'
                  }`}
                >
                  <span
                    style={{ backgroundColor: w.color }}
                    className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                  />
                  <span className="truncate">{w.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#3A232B] mb-2">Warna Pita Sutra</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {RIBBON_OPTIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, ribbonColor: r.color }))}
                  className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                    draft.ribbonColor === r.color
                      ? 'border-[#B76E79] bg-[#FFF0F5]'
                      : 'border-[#EBD8DD] bg-[#FAF5EE]'
                  }`}
                >
                  <span
                    style={{ backgroundColor: r.color }}
                    className="w-4 h-4 rounded-full shrink-0"
                  />
                  <span className="truncate">{r.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3A232B] mb-1">
              Tulisan Kartu Gantung (Hang-Tag)
            </label>
            <input
              type="text"
              value={draft.hangTag}
              onChange={(e) => setDraft((p) => ({ ...p, hangTag: e.target.value }))}
              placeholder="Untuk Kiran"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
            />
          </div>
        </div>

        {/* One-Tap Visual Grid of 16 Approved Flowers */}
        <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-4">
          <h3 className="font-display text-xl font-semibold text-[#3A232B] mb-1">
            Ketuk untuk Menambah Bunga (16 Pilihan)
          </h3>
          <p className="text-xs text-[#7A5A65] mb-3">
            Setiap bunga langsung muncul pada pratinjau buket di atas
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {FLOWER_CATALOG.map((flower) => (
              <button
                key={flower.id}
                type="button"
                onClick={() => handleAddFlower(flower.id)}
                className="p-2.5 rounded-2xl bg-[#FAF5EE] hover:bg-[#FFF0F5] border border-[#EBD8DD] flex flex-col items-center text-center transition-all active:scale-95"
              >
                <FlowerArtwork flowerId={flower.id} size={46} />
                <span className="text-[11px] font-semibold text-[#3A232B] mt-1.5 leading-tight">
                  {flower.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Active Stems & Optional Personal Notes */}
        <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-4 space-y-3">
          <h3 className="font-display text-xl font-semibold text-[#3A232B]">
            Daftar Tangkai Terpilih ({draft.stems.length})
          </h3>

          {draft.stems.map((stem, index) => {
            const meta = FLOWER_CATALOG.find((f) => f.id === stem.flowerId) || FLOWER_CATALOG[0];
            return (
              <div
                key={stem.id}
                className="bg-[#FAF5EE] border border-[#EBD8DD] rounded-2xl p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FlowerArtwork flowerId={stem.flowerId} size={36} />
                    <div>
                      <p className="text-xs font-semibold text-[#3A232B]">
                        {index + 1}. {meta.name}
                      </p>
                      <p className="text-[11px] text-[#7A5A65] line-clamp-1">
                        {meta.defaultMeaning}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSetCenterpiece(stem.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                        stem.isCenterpiece
                          ? 'bg-[#B76E79] text-white'
                          : 'bg-[#FFFDF9] border border-[#EBD8DD] text-[#7A5A65]'
                      }`}
                    >
                      {stem.isCenterpiece ? 'Bunga Utama' : 'Jadikan Utama'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveStem(stem.id)}
                      aria-label="Hapus tangkai"
                      className="p-1.5 rounded-full text-[#B83B4E] hover:bg-[#FFF0F5]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={stem.personalNote || ''}
                  onChange={(e) => handleNoteChange(stem.id, e.target.value)}
                  placeholder="Catatan pribadi dari Arkan (opsional — kosongkan jika tidak perlu)"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border border-[#EBD8DD] text-xs"
                />
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleSave}
            className="w-full py-3 rounded-full bg-[#B76E79] text-white text-xs font-semibold shadow-xs"
          >
            Simpan Buket
          </button>

          {savedNotice && (
            <p className="text-xs text-[#6E8F71] font-medium text-center">{savedNotice}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminWhatsAppTab({ waStats, highlights, onSaveWhatsAppData }) {
  const [parsedResult, setParsedResult] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set(highlights.map((h) => h.id)));
  const [contextNotes, setContextNotes] = useState(() => {
    const map = {};
    highlights.forEach((h) => {
      if (h.contextNote) map[h.id] = h.contextNote;
    });
    return map;
  });
  const [viewMode, setViewMode] = useState('auto');
  const [senderFilter, setSenderFilter] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const handleTxtUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      const result = parseWhatsAppExport(content);
      setParsedResult(result);
    };
    reader.readAsText(file, 'utf-8');
  };

  const toggleSelectMessage = (msg) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(msg.id)) next.delete(msg.id);
      else next.add(msg.id);
      return next;
    });
  };

  const candidateList = useMemo(() => {
    if (!parsedResult) return [];
    const base =
      viewMode === 'auto' ? parsedResult.sweetRecommendations : parsedResult.messages;
    return base
      .filter((m) => (senderFilter === 'Semua' ? true : m.sender === senderFilter))
      .filter((m) =>
        searchQuery.trim()
          ? m.text.toLowerCase().includes(searchQuery.toLowerCase())
          : true
      )
      .slice(0, 60);
  }, [parsedResult, viewMode, senderFilter, searchQuery]);

  const handleSaveChatMemory = async () => {
    const sourcePool = parsedResult ? parsedResult.messages : highlights;
    const existingMap = new Map(highlights.map((h) => [h.id, h]));
    const sourceMap = new Map(sourcePool.map((m) => [m.id, m]));

    const finalHighlights = Array.from(selectedIds)
      .map((id) => sourceMap.get(id) || existingMap.get(id))
      .filter(Boolean)
      .map((item) => ({
        ...item,
        contextNote: contextNotes[item.id] || '',
      }));

    const finalStats = parsedResult ? parsedResult.stats : waStats;
    await onSaveWhatsAppData(finalStats, finalHighlights);
    setSavedNotice('Statistik dan kutipan chat WhatsApp berhasil disimpan.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#3A232B]">
          Unggah Ekspor Chat WhatsApp (.txt)
        </h3>
        <p className="text-xs text-[#7A5A65]">
          Baris media kosong dan sistem otomatis disaring. Kamu bisa memilih dari Rekomendasi Chat Manis atau mencari manual.
        </p>

        <label className="block border-2 border-dashed border-[#DFC6CE] bg-[#FAF5EE] rounded-2xl p-4 text-center cursor-pointer hover:bg-[#FFF0F5]/60">
          <Upload className="w-5 h-5 text-[#B76E79] mx-auto mb-1" />
          <span className="text-xs font-semibold text-[#3A232B] block">
            Pilih file _chat.txt dari WhatsApp
          </span>
          <input type="file" accept=".txt,text/plain" onChange={handleTxtUpload} className="hidden" />
        </label>

        {(parsedResult?.stats || waStats) && (
          <div className="bg-[#FAF5EE] border border-[#EBD8DD] rounded-xl p-3.5 text-xs space-y-1">
            <p className="font-semibold text-[#3A232B]">
              Ringkasan Terbaca: {(parsedResult?.stats || waStats).totalMessages.toLocaleString('id-ID')} pesan bersih
            </p>
            <p className="text-[#7A5A65]">
              Arkan {(parsedResult?.stats || waStats).arkanPct}% &bull; Kiran{' '}
              {(parsedResult?.stats || waStats).kiranPct}% &bull; Jam aktif{' '}
              {(parsedResult?.stats || waStats).peakHour}
            </p>
          </div>
        )}
      </div>

      {parsedResult && (
        <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setViewMode('auto')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  viewMode === 'auto'
                    ? 'bg-[#B76E79] text-white'
                    : 'bg-[#FAF5EE] border border-[#EBD8DD] text-[#7A5A65]'
                }`}
              >
                Rekomendasi Manis ({parsedResult.sweetRecommendations.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('manual')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  viewMode === 'manual'
                    ? 'bg-[#B76E79] text-white'
                    : 'bg-[#FAF5EE] border border-[#EBD8DD] text-[#7A5A65]'
                }`}
              >
                Cari &amp; Pilih Manual
              </button>
            </div>

            <div className="flex gap-1.5">
              {['Semua', 'Arkan', 'Kiran'].map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSenderFilter(role)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium ${
                    senderFilter === role
                      ? 'bg-[#3A232B] text-white'
                      : 'bg-[#FAF5EE] border border-[#EBD8DD] text-[#7A5A65]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {viewMode === 'manual' && (
            <div className="relative">
              <Search className="w-4 h-4 text-[#7A5A65] absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kata atau momen tertentu..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
              />
            </div>
          )}

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {candidateList.map((msg) => {
              const checked = selectedIds.has(msg.id);
              return (
                <div
                  key={msg.id}
                  className={`p-3 rounded-2xl border transition-all ${
                    checked
                      ? 'bg-[#FFF0F5]/75 border-[#B76E79]'
                      : 'bg-[#FAF5EE] border-[#EBD8DD]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSelectMessage(msg)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[#B76E79] border-[#B76E79] text-white'
                          : 'bg-[#FFFDF9] border-[#D8B8C0]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-semibold text-[#B76E79]">{msg.sender}</span>
                        <span className="text-[#7A5A65]">
                          {msg.dateStr} {msg.timeStr}
                        </span>
                      </div>
                      <p className="text-xs text-[#3A232B] leading-relaxed whitespace-pre-line">
                        {msg.text}
                      </p>
                      {checked && (
                        <input
                          type="text"
                          value={contextNotes[msg.id] || ''}
                          onChange={(e) =>
                            setContextNotes((prev) => ({ ...prev, [msg.id]: e.target.value }))
                          }
                          placeholder="Tambahkan catatan sticky-note (opsional)"
                          className="mt-2 w-full px-3 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#EBD8DD] text-xs"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleSaveChatMemory}
        className="w-full py-3 rounded-full bg-[#B76E79] text-white text-xs font-semibold shadow-xs"
      >
        Simpan Kilas Balik Chat ({selectedIds.size} Terpilih)
      </button>

      {savedNotice && (
        <p className="text-xs text-[#6E8F71] font-medium text-center">{savedNotice}</p>
      )}
    </div>
  );
}

function AdminLettersCapsuleBgmTab({ settings, onSaveSettings, onUploadBgmFile }) {
  const [loveLetter, setLoveLetter] = useState(settings.love_letter || '');
  const [openWhenNotes, setOpenWhenNotes] = useState(
    Array.isArray(settings.open_when_notes) ? settings.open_when_notes : []
  );
  const [vouchers, setVouchers] = useState(
    Array.isArray(settings.date_vouchers) ? settings.date_vouchers : []
  );
  const [capsuleMessage, setCapsuleMessage] = useState(settings.capsule_message || '');
  const [bgmUrl, setBgmUrl] = useState(settings.bgm_url || '');
  const [pinCode, setPinCode] = useState(settings.pin_code || '020526');
  const [supaCfg, setSupaCfg] = useState(() => getSupabaseCredentials());
  const [savedNotice, setSavedNotice] = useState('');
  const [isUploadingBgm, setIsUploadingBgm] = useState(false);
  const [bgmStatus, setBgmStatus] = useState({ type: '', text: '' });

  const addEnvelope = () => {
    setOpenWhenNotes((prev) => [
      ...prev,
      { id: `env-${Date.now()}`, condition: 'Buka saat kamu merindukanku', message: '' },
    ]);
  };

  const addVoucher = () => {
    setVouchers((prev) => [
      ...prev,
      {
        id: `vch-${Date.now()}`,
        title: 'Makan Malam Pilihan Kiran',
        description: 'Bebas pilih tempat dan menu favoritmu kapan pun',
        claimedAt: null,
      },
    ]);
  };

  const handleSaveAll = async () => {
    safeStorage.set(
      STORAGE_KEYS.SUPABASE_CFG,
      JSON.stringify({ url: supaCfg.url, anonKey: supaCfg.anonKey })
    );

    await onSaveSettings({
      ...settings,
      love_letter: loveLetter,
      open_when_notes: openWhenNotes,
      date_vouchers: vouchers,
      capsule_message: capsuleMessage,
      bgm_url: bgmUrl,
      pin_code: pinCode.length === 6 ? pinCode : '020526',
    });

    setSavedNotice('Semua surat, voucher, kapsul, dan pengaturan berhasil disimpan.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleAudioUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBgm(true);
    setBgmStatus({ type: 'info', text: 'Mengunggah audio latar ke penyimpanan...' });
    try {
      let uploadedUrl = '';
      if (typeof onUploadBgmFile === 'function') {
        uploadedUrl = await onUploadBgmFile(file);
      } else {
        const sb = createSafeSupabaseClient();
        if (sb) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const path = `bgm/${Date.now()}-${safeName}`;
          const up = await sb.uploadFile('memories', path, file, file.type || 'audio/mpeg');
          if (up.publicUrl) uploadedUrl = up.publicUrl;
        }
        if (!uploadedUrl) {
          uploadedUrl = URL.createObjectURL(file);
        }
      }

      if (uploadedUrl) {
        setBgmUrl(uploadedUrl);
        await onSaveSettings({
          ...settings,
          love_letter: loveLetter,
          open_when_notes: openWhenNotes,
          date_vouchers: vouchers,
          capsule_message: capsuleMessage,
          bgm_url: uploadedUrl,
          pin_code: pinCode.length === 6 ? pinCode : '020526',
        });
        setBgmStatus({ type: 'success', text: 'Audio BGM berhasil diunggah dan tersimpan.' });
      } else {
        setBgmStatus({ type: 'error', text: 'Gagal mendapatkan tautan audio.' });
      }
    } catch (err) {
      setBgmStatus({
        type: 'error',
        text: err?.message || 'Gagal mengunggah file audio. Coba lagi.',
      });
    } finally {
      setIsUploadingBgm(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Love Letter */}
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-xl font-semibold text-[#3A232B]">
          Surat Cinta Utama
        </h3>
        <textarea
          rows={6}
          value={loveLetter}
          onChange={(e) => setLoveLetter(e.target.value)}
          placeholder="Tuliskan isi surat dari hati Arkan untuk Kiran..."
          className="w-full px-3.5 py-3 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs leading-relaxed"
        />
      </div>

      {/* Buka Saat... Envelopes */}
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-[#3A232B]">
            Amplop &ldquo;Buka Saat...&rdquo;
          </h3>
          <button
            type="button"
            onClick={addEnvelope}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF0F5] border border-[#EBD8DD] text-xs font-semibold text-[#B76E79]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Amplop</span>
          </button>
        </div>

        {openWhenNotes.map((env, idx) => (
          <div key={env.id} className="bg-[#FAF5EE] border border-[#EBD8DD] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={env.condition}
                onChange={(e) =>
                  setOpenWhenNotes((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, condition: e.target.value } : item))
                  )
                }
                placeholder="Judul kondisi (mis. Buka saat lelah)"
                className="flex-1 px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#EBD8DD] text-xs font-semibold"
              />
              <button
                type="button"
                onClick={() => setOpenWhenNotes((prev) => prev.filter((_, i) => i !== idx))}
                className="p-1.5 text-[#B83B4E]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={env.message}
              onChange={(e) =>
                setOpenWhenNotes((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, message: e.target.value } : item))
                )
              }
              placeholder="Isi pesan di dalam amplop..."
              className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#EBD8DD] text-xs"
            />
          </div>
        ))}
      </div>

      {/* Date Vouchers */}
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-[#3A232B]">
            Voucher Kencan
          </h3>
          <button
            type="button"
            onClick={addVoucher}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF0F5] border border-[#EBD8DD] text-xs font-semibold text-[#B76E79]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Voucher</span>
          </button>
        </div>

        {vouchers.map((v, idx) => (
          <div key={v.id} className="bg-[#FAF5EE] border border-[#EBD8DD] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={v.title}
                onChange={(e) =>
                  setVouchers((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                  )
                }
                placeholder="Nama voucher"
                className="flex-1 px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#EBD8DD] text-xs font-semibold"
              />
              <button
                type="button"
                onClick={() => setVouchers((prev) => prev.filter((_, i) => i !== idx))}
                className="p-1.5 text-[#B83B4E]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={v.description || ''}
              onChange={(e) =>
                setVouchers((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                )
              }
              placeholder="Deskripsi singkat voucher"
              className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#EBD8DD] text-xs"
            />
          </div>
        ))}
      </div>

      {/* Dec 31 Time Capsule */}
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-xl font-semibold text-[#3A232B]">
          Pesan Kapsul Tahun Baru (31 Desember 2026)
        </h3>
        <textarea
          rows={4}
          value={capsuleMessage}
          onChange={(e) => setCapsuleMessage(e.target.value)}
          placeholder="Pesan rahasia yang baru terbuka pada malam pergantian tahun 2027..."
          className="w-full px-3.5 py-3 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs leading-relaxed"
        />
      </div>

      {/* BGM & System Settings */}
      <div className="bg-[#FFFDF9] border border-[#EBD8DD] rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#3A232B]">
          Musik Latar (BGM) &amp; Koneksi Database
        </h3>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#3A232B]">
            Tautan Audio MP3 Latar
          </label>
          <input
            type="text"
            value={bgmUrl}
            onChange={(e) => setBgmUrl(e.target.value)}
            placeholder="https://... (atau unggah file MP3 di bawah)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
          />
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FFF0F5] border border-[#EBD8DD] text-xs font-semibold text-[#B76E79] cursor-pointer">
            <Music className="w-3.5 h-3.5" />
            <span>{isUploadingBgm ? 'Mengunggah Audio...' : 'Unggah File MP3'}</span>
            <input
              type="file"
              accept="audio/*"
              disabled={isUploadingBgm}
              onChange={handleAudioUpload}
              className="hidden"
            />
          </label>
          {bgmStatus.text && (
            <p
              className={`text-xs font-medium ${
                bgmStatus.type === 'error'
                  ? 'text-[#B83B4E]'
                  : bgmStatus.type === 'success'
                  ? 'text-[#6E8F71]'
                  : 'text-[#7A5A65]'
              }`}
            >
              {bgmStatus.text}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F1E4E8]">
          <div>
            <label className="block text-xs font-semibold text-[#3A232B] mb-1">
              Kode PIN Layar Pembuka (6 Digit)
            </label>
            <input
              type="text"
              maxLength={6}
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3A232B] mb-1">
              Supabase URL (Opsional)
            </label>
            <input
              type="text"
              value={supaCfg.url}
              onChange={(e) => setSupaCfg((p) => ({ ...p, url: e.target.value }))}
              placeholder="https://xyz.supabase.co"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3A232B] mb-1">
            Supabase Anon Key (Opsional)
          </label>
          <input
            type="password"
            value={supaCfg.anonKey}
            onChange={(e) => setSupaCfg((p) => ({ ...p, anonKey: e.target.value }))}
            placeholder="eyJ..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#FAF5EE] border border-[#EBD8DD] text-xs"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleSaveAll}
        className="w-full py-3.5 rounded-full bg-[#B76E79] text-white text-xs font-semibold shadow-sm"
      >
        Simpan Semua Perubahan
      </button>

      {savedNotice && (
        <p className="text-xs text-[#6E8F71] font-medium text-center">{savedNotice}</p>
      )}
    </div>
  );
}

function AdminDashboardScreen({
  settings,
  photos,
  highlights,
  onSaveSettings,
  onAddPhoto,
  onDeletePhoto,
  onSaveWhatsAppData,
  onUploadBgmFile,
  onPreviewAsKiran,
  onTestFromPin,
  onAdminLogout,
}) {
  const [activeTab, setActiveTab] = useState('bouquet');
  const [photoStatus, setPhotoStatus] = useState('');

  const handlePhotoAddWrapper = async (payload) => {
    setPhotoStatus('');
    await onAddPhoto(payload);
    setPhotoStatus('Foto berhasil ditambahkan ke galeri Polaroid.');
    setTimeout(() => setPhotoStatus(''), 3000);
  };

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-[#3A232B] font-body pb-16 relative z-10">
      <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#EBD8DD]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-[#B76E79] font-semibold">
              Studio Kurator
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#3A232B]">
              Untuk sayangku, Kiran
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPreviewAsKiran}
              className="px-3.5 py-1.5 rounded-full bg-[#B76E79] text-white text-xs font-semibold"
            >
              Lihat Tampilan dari Sisi Kiran
            </button>
            <button
              type="button"
              onClick={onTestFromPin}
              className="px-3.5 py-1.5 rounded-full bg-[#FFF0F5] border border-[#EBD8DD] text-[#3A232B] text-xs font-semibold"
            >
              Uji dari Layar PIN
            </button>
            <button
              type="button"
              onClick={onAdminLogout}
              className="px-3 py-1.5 rounded-full border border-[#EBD8DD] text-[#7A5A65] text-xs font-medium"
            >
              Keluar
            </button>
          </div>
        </div>

        {/* Studio Navigation Tabs */}
        <div className="max-w-4xl mx-auto px-4 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'bouquet', label: 'Studio Buket Bunga' },
            { id: 'photos', label: 'Foto Kenangan' },
            { id: 'whatsapp', label: 'Upload Chat WA' },
            { id: 'letters', label: 'Surat, Voucher & BGM' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-[#3A232B] text-[#FFFDF9]'
                  : 'bg-[#FAF5EE] border border-[#EBD8DD] text-[#7A5A65]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5">
        {activeTab === 'bouquet' && (
          <AdminBouquetTab
            bouquet={settings.flower_bouquet}
            onSaveBouquet={(nextBouquet) =>
              onSaveSettings({ ...settings, flower_bouquet: nextBouquet })
            }
          />
        )}
        {activeTab === 'photos' && (
          <AdminPhotosTab
            photos={photos}
            onAddPhoto={handlePhotoAddWrapper}
            onDeletePhoto={onDeletePhoto}
            statusMsg={photoStatus}
          />
        )}
        {activeTab === 'whatsapp' && (
          <AdminWhatsAppTab
            waStats={settings.wa_stats}
            highlights={highlights}
            onSaveWhatsAppData={onSaveWhatsAppData}
          />
        )}
        {activeTab === 'letters' && (
          <AdminLettersCapsuleBgmTab
            settings={settings}
            onSaveSettings={onSaveSettings}
            onUploadBgmFile={onUploadBgmFile}
          />
        )}
      </main>
    </div>
  );
}

// ============================================================================
// 14. MAIN KEEPSAKE CONTROLLER (STATE MACHINE, AUDIO & SUPABASE SYNC)
// ============================================================================
function KeepsakeController() {
  useEditorialStyles();

  // Brand-new visitors ALWAYS start on 'PIN_LOCK'
  const [screen, setScreen] = useState('PIN_LOCK');
  const [activeChapter, setActiveChapter] = useState(1);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(
    () => safeStorage.get(STORAGE_KEYS.ADMIN_AUTH, '') === 'true'
  );
  const [adminCapsuleBypass, setAdminCapsuleBypass] = useState(false);

  const [settings, setSettings] = useState(() => {
    try {
      const raw = safeStorage.get(STORAGE_KEYS.SETTINGS, '');
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch (_) {}
    return DEFAULT_SETTINGS;
  });

  const [photos, setPhotos] = useState(() => {
    try {
      const raw = safeStorage.get(STORAGE_KEYS.PHOTOS, '');
      if (raw) return JSON.parse(raw) || [];
    } catch (_) {}
    return [];
  });

  const [highlights, setHighlights] = useState(() => {
    try {
      const raw = safeStorage.get(STORAGE_KEYS.HIGHLIGHTS, '');
      if (raw) return JSON.parse(raw) || [];
    } catch (_) {}
    return [];
  });

  const audioRef = useRef(null);
  const [isPlayingBgm, setIsPlayingBgm] = useState(false);

  // Sync from Supabase on mount if configured
  useEffect(() => {
    let mounted = true;
    async function loadRemote() {
      const sb = createSafeSupabaseClient();
      if (!sb) return;
      try {
        const [setRes, photoRes, hiRes] = await Promise.all([
          sb.selectAll('keepsake_settings', 'id.asc'),
          sb.selectAll('keepsake_photos', 'created_at.desc'),
          sb.selectAll('keepsake_chat_highlights', 'created_at.asc'),
        ]);
        if (!mounted) return;
        if (Array.isArray(setRes.data) && setRes.data[0]) {
          const merged = { ...DEFAULT_SETTINGS, ...setRes.data[0] };
          setSettings(merged);
          safeStorage.set(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
        }
        if (Array.isArray(photoRes.data)) {
          setPhotos(photoRes.data);
          safeStorage.set(STORAGE_KEYS.PHOTOS, JSON.stringify(photoRes.data));
        }
        if (Array.isArray(hiRes.data)) {
          const normalized = hiRes.data.map((row) => ({
            id: row.id,
            sender: row.sender,
            dateStr: row.message_date || '',
            timeStr: row.message_time || '',
            text: row.message_text || '',
            contextNote: row.context_note || '',
          }));
          setHighlights(normalized);
          safeStorage.set(STORAGE_KEYS.HIGHLIGHTS, JSON.stringify(normalized));
        }
      } catch (_) {}
    }
    loadRemote();
    return () => {
      mounted = false;
    };
  }, []);

  // Gentle BGM fade-in helper triggered directly inside final PIN digit tap
  const startBgmWithFade = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !settings.bgm_url) return;
    try {
      audio.volume = 0.05;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlayingBgm(true);
            let vol = 0.05;
            const fade = setInterval(() => {
              vol = Math.min(0.65, vol + 0.06);
              audio.volume = vol;
              if (vol >= 0.65) clearInterval(fade);
            }, 180);
          })
          .catch(() => setIsPlayingBgm(false));
      } else {
        setIsPlayingBgm(true);
      }
    } catch (_) {
      setIsPlayingBgm(false);
    }
  }, [settings.bgm_url]);

  const toggleBgm = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !settings.bgm_url) return;
    if (isPlayingBgm) {
      audio.pause();
      setIsPlayingBgm(false);
    } else {
      audio
        .play()
        .then(() => {
          audio.volume = 0.65;
          setIsPlayingBgm(true);
        })
        .catch(() => setIsPlayingBgm(false));
    }
  }, [isPlayingBgm, settings.bgm_url]);

  // Explicit Top-Level Screen Transition Handlers
  const handleUnlockPin = useCallback(() => {
    startBgmWithFade();
    setActiveChapter(1);
    setScreen('KIRAN_APP');
  }, [startBgmWithFade]);

  const handleAdminUnlock = useCallback(() => {
    if (isAdminAuthenticated) {
      setScreen('ADMIN_DASHBOARD');
    } else {
      setScreen('ADMIN_LOGIN');
    }
  }, [isAdminAuthenticated]);

  const handleAdminLoginSuccess = useCallback(() => {
    setIsAdminAuthenticated(true);
    safeStorage.set(STORAGE_KEYS.ADMIN_AUTH, 'true');
    setScreen('ADMIN_DASHBOARD');
  }, []);

  const handleAdminLogout = useCallback(() => {
    setIsAdminAuthenticated(false);
    safeStorage.remove(STORAGE_KEYS.ADMIN_AUTH);
    setScreen('PIN_LOCK');
  }, []);

  // Persistence Actions
  const handleSaveSettings = useCallback(async (nextSettings) => {
    setSettings(nextSettings);
    safeStorage.set(STORAGE_KEYS.SETTINGS, JSON.stringify(nextSettings));
    const sb = createSafeSupabaseClient();
    if (sb) {
      await sb.upsertSettings(nextSettings);
    }
  }, []);

  const handleAddPhoto = useCallback(
    async ({ file, title, memoryDate, caption }) => {
      const processedBlob = await compressImageFile(file, 1400, 0.82);
      const sb = createSafeSupabaseClient();
      let finalUrl = '';

      if (sb) {
        const isJpeg = processedBlob.type === 'image/jpeg';
        const ext = isJpeg ? 'jpg' : (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
        const contentType = processedBlob.type || file.type || 'image/jpeg';
        const path = `polaroids/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const up = await sb.uploadFile('memories', path, processedBlob, contentType);
        if (up.error) {
          throw new Error(`Gagal mengunggah foto ke bucket memories: ${up.error.message}`);
        }
        if (up.publicUrl) finalUrl = up.publicUrl;
      }

      if (!finalUrl) {
        finalUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca data foto secara lokal.'));
          reader.readAsDataURL(processedBlob);
        });
      }

      const newPhoto = {
        id: `photo-${Date.now()}`,
        image_url: finalUrl,
        title: title.trim(),
        memory_date: memoryDate.trim(),
        caption: caption.trim(),
      };

      if (sb) {
        const ins = await sb.insertRow('keepsake_photos', {
          image_url: newPhoto.image_url,
          title: newPhoto.title,
          memory_date: newPhoto.memory_date,
          caption: newPhoto.caption,
        });
        if (ins.error) {
          throw new Error(`Foto terunggah, tetapi gagal menyimpan ke database: ${ins.error.message}`);
        }
        if (Array.isArray(ins.data) && ins.data[0]?.id) {
          newPhoto.id = ins.data[0].id;
        }
      }

      const nextPhotos = [newPhoto, ...photos];
      setPhotos(nextPhotos);
      safeStorage.set(STORAGE_KEYS.PHOTOS, JSON.stringify(nextPhotos));
    },
    [photos]
  );

  const handleDeletePhoto = useCallback(
    async (photoId) => {
      const nextPhotos = photos.filter((p) => p.id !== photoId);
      setPhotos(nextPhotos);
      safeStorage.set(STORAGE_KEYS.PHOTOS, JSON.stringify(nextPhotos));
      const sb = createSafeSupabaseClient();
      if (sb) {
        await sb.deleteRow('keepsake_photos', photoId);
      }
    },
    [photos]
  );

  const handleSaveWhatsAppData = useCallback(
    async (nextStats, nextHighlights) => {
      setHighlights(nextHighlights);
      safeStorage.set(STORAGE_KEYS.HIGHLIGHTS, JSON.stringify(nextHighlights));
      const nextSettings = { ...settings, wa_stats: nextStats };
      await handleSaveSettings(nextSettings);
    },
    [settings, handleSaveSettings]
  );

  const handleUploadBgmFile = useCallback(async (file) => {
    const sb = createSafeSupabaseClient();
    if (sb) {
      const path = `bgm/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const up = await sb.uploadFile('memories', path, file, file.type || 'audio/mpeg');
      if (up.publicUrl) return up.publicUrl;
    }
    return URL.createObjectURL(file);
  }, []);

  const handleClaimVoucher = useCallback(
    async (voucherId) => {
      const claimedStamp = new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
      const nextVouchers = (settings.date_vouchers || []).map((v) =>
        v.id === voucherId ? { ...v, claimedAt: claimedStamp } : v
      );
      await handleSaveSettings({ ...settings, date_vouchers: nextVouchers });
    },
    [settings, handleSaveSettings]
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <AmbientPetals />

      {settings.bgm_url && (
        <audio ref={audioRef} src={settings.bgm_url} loop preload="auto" />
      )}

      {screen === 'PIN_LOCK' && (
        <PinLockScreen
          expectedPin={settings.pin_code || '020526'}
          onUnlock={handleUnlockPin}
          onAdminUnlock={handleAdminUnlock}
        />
      )}

      {screen === 'KIRAN_APP' && (
        <KiranAppView
          settings={settings}
          photos={photos}
          highlights={highlights}
          activeChapter={activeChapter}
          onChangeChapter={setActiveChapter}
          isPlayingBgm={isPlayingBgm}
          onToggleBgm={toggleBgm}
          onAdminUnlock={handleAdminUnlock}
          isAdminAuthenticated={isAdminAuthenticated}
          onBackToAdmin={() => setScreen('ADMIN_DASHBOARD')}
          onClaimVoucher={handleClaimVoucher}
          adminCapsuleBypass={adminCapsuleBypass}
          onToggleAdminBypass={() => setAdminCapsuleBypass((p) => !p)}
        />
      )}

      {screen === 'ADMIN_LOGIN' && (
        <AdminLoginScreen
          expectedPassword={settings.admin_password || '020599'}
          onSuccess={handleAdminLoginSuccess}
          onCancel={() => setScreen('PIN_LOCK')}
        />
      )}

      {screen === 'ADMIN_DASHBOARD' && (
        <AdminDashboardScreen
          settings={settings}
          photos={photos}
          highlights={highlights}
          onSaveSettings={handleSaveSettings}
          onAddPhoto={handleAddPhoto}
          onDeletePhoto={handleDeletePhoto}
          onSaveWhatsAppData={handleSaveWhatsAppData}
          onUploadBgmFile={handleUploadBgmFile}
          onPreviewAsKiran={() => {
            setActiveChapter(1);
            setScreen('KIRAN_APP');
          }}
          onTestFromPin={() => setScreen('PIN_LOCK')}
          onAdminLogout={handleAdminLogout}
        />
      )}
    </div>
  );
}

// ============================================================================
// 15. ROOT EXPORT WITH GLOBAL ERROR CATCHER + REACT ERROR BOUNDARY
// ============================================================================
export default function App() {
  const [fatalError, setFatalError] = useState('');

  useEffect(() => {
    const onWinError = (event) => {
      if (event?.message) setFatalError(String(event.message));
    };
    const onRejection = (event) => {
      const msg = event?.reason?.message || String(event?.reason || '');
      if (msg && !msg.includes('play()')) setFatalError(msg);
    };
    window.addEventListener('error', onWinError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onWinError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  if (fatalError) {
    return (
      <div className="min-h-screen bg-[#FAF5EE] text-[#3A232B] font-body flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFDF9] border border-[#EBD8DD] rounded-3xl p-6 shadow-md text-center">
          <h1 className="font-display text-2xl font-semibold text-[#3A232B] mb-2">
            Kendala Teknis Terdeteksi
          </h1>
          <div className="bg-[#FFF0F5] border border-[#EBD8DD] rounded-xl p-3 text-left text-xs font-mono break-words mb-5">
            {fatalError}
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full py-3 px-5 rounded-full bg-[#B76E79] text-white font-semibold text-sm"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <KeepsakeController />
    </ErrorBoundary>
  );
}

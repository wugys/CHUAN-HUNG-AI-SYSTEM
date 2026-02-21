import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  Upload,
  X,
  Sparkles,
  Tag,
  Database,
  Building2,
  User,
  Edit3,
  Globe,
  Phone,
  Printer,
  MapPin,
  Smartphone,
  Mail,
  Save,
  Loader2,
  FileText,
  Facebook,
  Instagram,
  AtSign,
  Search,
  Contact,
  BarChart3,
  Lightbulb,
  FileSpreadsheet,
  Quote,
  Calendar,
  CheckSquare,
  TrendingUp,
  Plus,
  Settings,
  Home,
  Bell,
  UserCircle,
  LayoutGrid,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

type Category = '客戶' | '廠商' | '朋友';
type View = 'dashboard' | 'recognition' | 'management';

interface CardData {
  id: string;
  category: Category;
  rawText: string;
  companyName: string;
  taxId: string;
  website: string;
  companyPhone: string;
  fax: string;
  companyAddress: string;
  name: string;
  jobTitle: string;
  mobilePhone: string;
  email: string;
  notes: string;
  imageUrl: string | null;
}

const initialCardData: CardData = {
  id: '',
  category: '客戶',
  rawText: '',
  companyName: '',
  taxId: '',
  website: '',
  companyPhone: '',
  fax: '',
  companyAddress: '',
  name: '',
  jobTitle: '',
  mobilePhone: '',
  email: '',
  notes: '',
  imageUrl: null,
};

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [formData, setFormData] = useState<CardData>(initialCardData);
  const [savedCards, setSavedCards] = useState<CardData[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<'等待上傳' | '等待辨識' | '辨識完成'>('等待上傳');
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [alertModal, setAlertModal] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' }>({
    show: false,
    title: '',
    message: '',
    type: 'warning'
  });
  const [brandUrls, setBrandUrls] = useState({
    website: 'https://chuanhung.com',
    facebook: 'https://www.facebook.com/share/1KK7wk7kcz/?mibextid=wwXIfr',
    instagram: 'https://instagram.com/wugys',
    threads: 'https://www.threads.net/@wugys'
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedUrls = localStorage.getItem('brandUrls');
    if (savedUrls) {
      setBrandUrls(JSON.parse(savedUrls));
    }
    fetchSavedCards();
  }, []);

  const saveBrandUrls = (urls: typeof brandUrls) => {
    setBrandUrls(urls);
    localStorage.setItem('brandUrls', JSON.stringify(urls));
    setShowSettings(false);
  };

  const fetchSavedCards = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/appsheet/list');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          const mappedCards: CardData[] = data.map((row: any) => ({
            id: row.ID || '',
            category: row.屬性分類 || '客戶',
            rawText: '', // AppSheet doesn't store rawText in my current mapping
            companyName: row.公司名稱 || '',
            taxId: row.統編 || '',
            website: row.公司網址 || '',
            companyPhone: row.公司電話 || '',
            fax: row.傳真 || '',
            companyAddress: row.公司地址 || '',
            name: row.聯絡人姓名 || '',
            jobTitle: row.職稱 || '',
            mobilePhone: row.手機 || '',
            email: row.電子郵件 || '',
            notes: row.心得與看法 || '',
            imageUrl: null,
          }));
          setSavedCards(mappedCards);
        }
      }
    } catch (error) {
      console.error('Failed to fetch cards:', error);
    } finally {
      setIsLoading(false);
    }
  };


  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          // Resize image to max 1024px to speed up AI processing
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 1024;

          if (width > height) {
            if (width > maxDim) {
              height *= maxDim / width;
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width *= maxDim / height;
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Use JPEG with 0.8 quality for good balance of speed and clarity
          const compressedUrl = canvas.toDataURL('image/jpeg', 0.8);
          setFormData(prev => ({ ...prev, imageUrl: compressedUrl }));
          setStatus('等待辨識');
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setFormData(prev => ({ ...prev, imageUrl: null }));
    setStatus('等待上傳');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = async () => {
    if (!formData.imageUrl) return;

    setIsAnalyzing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      // Extract base64 data and mime type
      const base64Data = formData.imageUrl.split(',')[1];
      const mimeType = formData.imageUrl.split(';')[0].split(':')[1];

      const imagePart = {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      };

      const textPart = {
        text: '請辨識這張名片上的所有資訊，並將其分類填寫。如果找不到某個欄位的資訊，請留空字串。',
      };

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [imagePart, textPart] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rawText: { type: Type.STRING, description: '名片上所有可見的原始文字內容' },
              companyName: { type: Type.STRING, description: '公司名稱' },
              taxId: { type: Type.STRING, description: '統一編號 (統編)' },
              website: { type: Type.STRING, description: '公司網址 (網址、Website)' },
              companyPhone: { type: Type.STRING, description: '公司電話 (電話、Tel)' },
              fax: { type: Type.STRING, description: '傳真 (Fax)' },
              companyAddress: { type: Type.STRING, description: '公司地址 (地址、Add)' },
              name: { type: Type.STRING, description: '姓名' },
              jobTitle: { type: Type.STRING, description: '職稱 (例如：總經理、業務經理)' },
              mobilePhone: { type: Type.STRING, description: '手機 (Mobile、Cell)' },
              email: { type: Type.STRING, description: '電子郵件 (E-mail)' },
            },
          },
        },
      });

      if (response.text) {
        const result = JSON.parse(response.text);
        setFormData(prev => ({
          ...prev,
          rawText: result.rawText || '',
          companyName: result.companyName || '',
          taxId: result.taxId || '',
          website: result.website || '',
          companyPhone: result.companyPhone || '',
          fax: result.fax || '',
          companyAddress: result.companyAddress || '',
          name: result.name || '',
          jobTitle: result.jobTitle || '',
          mobilePhone: result.mobilePhone || '',
          email: result.email || '',
        }));
        setStatus('辨識完成');
      }
    } catch (error) {
      console.error('Error analyzing image:', error);
      setAlertModal({
        show: true,
        title: '辨識失敗',
        message: '辨識過程中發生錯誤，請稍後再試。',
        type: 'error'
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCategoryChange = (category: Category) => {
    setFormData(prev => ({ ...prev, category }));
  };

  const handleSave = async () => {
    if (!formData.name && !formData.companyName) {
      setAlertModal({
        show: true,
        title: '欄位未填',
        message: '請至少填寫姓名或公司名稱',
        type: 'warning'
      });
      return;
    }

    setIsSaving(true);

    try {
      // 1. 先獲取最新資料進行重複檢查
      const listResponse = await fetch('/api/appsheet/list');
      if (listResponse.ok) {
        const existingData = await listResponse.json();
        if (Array.isArray(existingData)) {
          const isDuplicate = existingData.some((row: any) => 
            (row["公司名稱"] || '').trim() === (formData.companyName || '').trim() && 
            (row["聯絡人姓名"] || '').trim() === (formData.name || '').trim()
          );

          if (isDuplicate) {
            setAlertModal({
              show: true,
              title: '偵測到重複資料',
              message: `公司：${formData.companyName}\n姓名：${formData.name}\n此客戶已存在於資料庫中。`,
              type: 'warning'
            });
            setIsSaving(false);
            return;
          }
        }
      }

      const now = new Date();
      const formattedDate = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
      const finalNotes = formData.notes ? `${formattedDate}\n${formData.notes}` : formattedDate;

      const newId = Date.now().toString();
      const newCard = {
        ...formData,
        id: newId,
        notes: finalNotes
      };

      // 2. 執行儲存
      const response = await fetch('/api/appsheet/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rows: [
            {
              "ID": newId,
              "屬性分類": formData.category,
              "公司名稱": formData.companyName,
              "統編": formData.taxId,
              "公司網址": formData.website,
              "公司電話": formData.companyPhone,
              "傳真": formData.fax,
              "公司地址": formData.companyAddress,
              "聯絡人姓名": formData.name,
              "職稱": formData.jobTitle,
              "手機": formData.mobilePhone,
              "電子郵件": formData.email,
              "心得與看法": finalNotes
            }
          ]
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save to AppSheet');
      }

      setSavedCards(prev => [newCard, ...prev]);
      
      // Reset form but keep category
      setFormData({
        ...initialCardData,
        category: formData.category,
      });
      setStatus('等待上傳');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setAlertModal({
        show: true,
        title: '儲存成功',
        message: '資料已成功儲存至 AppSheet！',
        type: 'success'
      });
    } catch (error) {
      console.error('Save error:', error);
      setAlertModal({
        show: true,
        title: '儲存失敗',
        message: '儲存至 AppSheet 失敗，請檢查網路或設定。',
        type: 'error'
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#333333] font-sans pb-8">
      {/* Header Section */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-md mx-auto px-4 py-2 flex items-center justify-between gap-2">
          {/* Logo/Title */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="bg-[#1152d4] rounded-lg p-1.5 flex items-center justify-center">
              <LayoutGrid className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-gray-900 hidden xs:block">
              銓宏 <span className="text-[#1152d4]">AI</span>
            </h1>
          </div>

          {/* Navigation Items */}
          <nav className="flex items-center justify-center gap-4 flex-1">
            <button 
              onClick={() => setView('dashboard')}
              className={`flex flex-col items-center gap-0.5 ${view === 'dashboard' ? 'text-[#1152d4]' : 'text-gray-400'}`}
            >
              <Home className={`w-5 h-5 ${view === 'dashboard' ? 'fill-current' : ''}`} />
              <span className="text-[9px] font-bold">首頁</span>
            </button>
            <button className="flex flex-col items-center gap-0.5 text-gray-400">
              <BarChart3 className="w-5 h-5" />
              <span className="text-[9px] font-medium">數據</span>
            </button>
            <button className="flex flex-col items-center gap-0.5 text-gray-400">
              <Bell className="w-5 h-5" />
              <span className="text-[9px] font-medium">通知</span>
            </button>
            <button className="flex flex-col items-center gap-0.5 text-gray-400">
              <UserCircle className="w-5 h-5" />
              <span className="text-[9px] font-medium">帳戶</span>
            </button>
          </nav>

          <button 
            onClick={() => setShowSettings(true)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors shrink-0"
          >
            <Settings className="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto p-4 space-y-8">
        {view === 'dashboard' ? (
          <>
            {/* Section 1: Brand Management */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <span className="w-1 h-5 bg-[#1152d4] rounded-full"></span>
                  銓宏品牌管理
                </h2>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">BRAND PRESENCE</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <a 
                  href={brandUrls.website} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bg-white p-2 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center gap-1 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-[#1152d4] shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-[10px] leading-tight">銓宏官網</p>
                    <p className="text-[8px] text-gray-400 hidden xs:block">Official</p>
                  </div>
                </a>
                <a 
                  href={brandUrls.facebook} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="relative bg-white p-2 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center gap-1 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-100/50 flex items-center justify-center text-blue-600 shrink-0">
                    <Facebook className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-[10px] leading-tight">Facebook</p>
                    <p className="text-[8px] text-gray-400 hidden xs:block">Social</p>
                  </div>
                  <button className="absolute -top-1 -right-1 bg-[#1152d4] text-white rounded-full p-0.5 shadow-lg flex items-center justify-center hover:scale-110 transition-transform">
                    <Plus className="w-2 h-2" />
                  </button>
                </a>
                <a 
                  href={brandUrls.instagram} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bg-white p-2 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center gap-1 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-pink-50 flex items-center justify-center text-pink-500 shrink-0">
                    <Instagram className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-[10px] leading-tight">Instagram</p>
                    <p className="text-[8px] text-gray-400 hidden xs:block">Visual</p>
                  </div>
                </a>
                <a 
                  href={brandUrls.threads} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bg-white p-2 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center gap-1 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-900 shrink-0">
                    <AtSign className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-[10px] leading-tight">Threads</p>
                    <p className="text-[8px] text-gray-400 hidden xs:block">Micro</p>
                  </div>
                </a>
              </div>
            </section>

            {/* Section 2: Customer Management */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <span className="w-1 h-5 bg-[#1152d4] rounded-full"></span>
                  客戶管理
                </h2>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">CUSTOMER MANAGEMENT</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div 
                  onClick={() => {
                    setView('management');
                    fetchSavedCards();
                  }}
                  className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group"
                >
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-100 transition-colors shrink-0">
                    <Search className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">客戶資料管理</h3>
                    <p className="text-[10px] text-gray-400 truncate">完整客戶名錄</p>
                  </div>
                </div>
                <div 
                  onClick={() => setView('recognition')}
                  className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-100 transition-colors shrink-0">
                    <Contact className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">AI名片識別</h3>
                    <p className="text-[10px] text-gray-400 truncate">自動化掃描匯入</p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600 group-hover:bg-purple-100 transition-colors shrink-0">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">CRM資料分析</h3>
                    <p className="text-[10px] text-gray-400 truncate">消費行為分析</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Proposal & Quoting */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <span className="w-1 h-5 bg-[#1152d4] rounded-full"></span>
                  提案與報價
                </h2>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">PROPOSAL & QUOTING</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-100 transition-colors shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">初步構想提案</h3>
                    <p className="text-[10px] text-gray-400 truncate">創意發想與草案</p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600 group-hover:bg-orange-100 transition-colors shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">產品正式提案</h3>
                    <p className="text-[10px] text-gray-400 truncate">客戶審核中文件</p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600 group-hover:bg-amber-100 transition-colors shrink-0">
                    <Quote className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">產品報價</h3>
                    <p className="text-[10px] text-gray-400 truncate">歷史報價追蹤</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 4: Production Schedule */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <span className="w-1 h-5 bg-[#1152d4] rounded-full"></span>
                  產品生產排程
                </h2>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">PRODUCTION SCHEDULE</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-cyan-50 flex items-center justify-center text-cyan-600 group-hover:bg-cyan-100 transition-colors shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">生產排程週表</h3>
                    <p className="text-[10px] text-gray-400 truncate">本週生產計畫</p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 group-hover:bg-rose-100 transition-colors shrink-0">
                    <CheckSquare className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">待辦事項查詢</h3>
                    <p className="text-[10px] text-gray-400 truncate">各車間任務</p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-2 hover:border-[#1152d4] transition-all cursor-pointer active:scale-95 group">
                  <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center text-teal-600 group-hover:bg-teal-100 transition-colors shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm truncate">產品進度更新</h3>
                    <p className="text-[10px] text-gray-400 truncate">掌握訂單進度</p>
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : view === 'recognition' ? (
          <>
            {/* Recognition View Header */}
            <div className="flex items-center justify-between mb-4">
              <button 
                onClick={() => setView('dashboard')}
                className="flex items-center gap-1 text-gray-500 hover:text-[#1152d4] transition-colors"
              >
                <Home className="w-4 h-4" />
                <span className="text-sm font-bold">返回首頁</span>
              </button>
              <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                status === '等待上傳' ? 'bg-gray-100 text-gray-500' :
                status === '等待辨識' ? 'bg-blue-50 text-blue-600' :
                'bg-green-50 text-green-600'
              }`}>
                {status}
              </div>
            </div>

            {/* Upload & Analyze Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex flex-col items-center justify-center">
                {!formData.imageUrl ? (
                  <div 
                    className="w-full max-w-md aspect-video border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-10 h-10 text-gray-400 mb-3" />
                    <p className="text-gray-600 font-medium">點擊上傳名片圖片</p>
                    <p className="text-gray-400 text-sm mt-1">支援 JPG, PNG 格式</p>
                  </div>
                ) : (
                  <div className="relative w-full max-w-md">
                    <img 
                      src={formData.imageUrl} 
                      alt="Business Card" 
                      className="w-full rounded-xl shadow-md object-contain max-h-[300px]"
                    />
                    <button 
                      onClick={removeImage}
                      className="absolute -top-3 -right-3 bg-white rounded-full p-1.5 shadow-md hover:bg-gray-100 text-gray-500"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*" 
                  className="hidden" 
                />

                <div className="w-full max-w-md flex flex-col gap-3 mt-6">
                  <button
                    onClick={handleAnalyze}
                    disabled={!formData.imageUrl || isAnalyzing}
                    className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                      !formData.imageUrl 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                        : 'bg-[#1152d4] hover:bg-[#0d41a8] text-white shadow-md hover:shadow-lg'
                    }`}
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        AI 分析中...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        開始 AI 分析
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Category Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-1.5 bg-blue-50 rounded-lg text-[#1152d4]">
                  <Tag className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-800">屬性分類</h2>
              </div>
              <div className="flex bg-gray-100 p-1 rounded-xl">
                {(['客戶', '廠商', '朋友'] as Category[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => handleCategoryChange(cat)}
                    className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${
                      formData.category === cat 
                        ? 'bg-white text-[#1152d4] shadow-sm' 
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </section>

            {/* System Analysis Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-1.5 bg-blue-50 rounded-lg text-[#1152d4]">
                  <FileText className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-800">系統分析</h2>
              </div>
              <textarea
                name="rawText"
                value={formData.rawText}
                onChange={handleInputChange}
                placeholder="AI 辨識出的原始文字摘要將出現在此..."
                className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl text-gray-600 text-sm focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none resize-none"
              />
            </section>

            {/* Company Info Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-6">
                <div className="p-1.5 bg-blue-50 rounded-lg text-[#1152d4]">
                  <Building2 className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-800">公司資訊</h2>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">公司名稱</label>
                  <input
                    type="text"
                    name="companyName"
                    value={formData.companyName}
                    onChange={handleInputChange}
                    className="w-full p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">統編</label>
                    <input
                      type="text"
                      name="taxId"
                      value={formData.taxId}
                      onChange={handleInputChange}
                      className="w-full p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">公司網址</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Globe className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        name="website"
                        value={formData.website}
                        onChange={handleInputChange}
                        className="w-full pl-10 p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">公司電話</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Phone className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        name="companyPhone"
                        value={formData.companyPhone}
                        onChange={handleInputChange}
                        className="w-full pl-10 p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">傳真</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Printer className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        name="fax"
                        value={formData.fax}
                        onChange={handleInputChange}
                        className="w-full pl-10 p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">公司地址</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <MapPin className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      name="companyAddress"
                      value={formData.companyAddress}
                      onChange={handleInputChange}
                      className="w-full pl-10 p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Contact Info Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-6">
                <div className="p-1.5 bg-blue-50 rounded-lg text-[#1152d4]">
                  <User className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-800">聯絡人資訊</h2>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">姓名</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">職稱</label>
                    <input
                      type="text"
                      name="jobTitle"
                      value={formData.jobTitle}
                      onChange={handleInputChange}
                      className="w-full p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">手機</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Smartphone className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      name="mobilePhone"
                      value={formData.mobilePhone}
                      onChange={handleInputChange}
                      className="w-full pl-10 p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">電子郵件</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="w-full pl-10 p-3 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none transition-all"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Notes Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-1.5 bg-blue-50 rounded-lg text-[#1152d4]">
                  <Edit3 className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-800">備註與心得</h2>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">心得與看法</label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  placeholder="紀錄洽談重點..."
                  className="w-full h-32 p-4 bg-white border border-gray-200 rounded-xl text-gray-800 focus:ring-2 focus:ring-[#1152d4] focus:border-transparent outline-none resize-none transition-all"
                />
              </div>
            </section>

            {/* Save Button */}
            <button
              onClick={handleSave}
              disabled={isSaving}
              className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all ${
                isSaving ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#2D2D2D] hover:bg-black text-white'
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  儲存中...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  儲存至資料庫 (AppSheet)
                </>
              )}
            </button>
          </>
        ) : (
          /* Management View */
          <div className="space-y-6 max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-50 rounded-lg text-[#1152d4]">
                  <Database className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-800">客戶資料列表</h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
                  <span className="text-xs text-gray-500 font-medium">每頁顯示:</span>
                  <select 
                    value={itemsPerPage}
                    onChange={(e) => {
                      setItemsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="text-xs font-bold text-gray-700 outline-none bg-transparent"
                  >
                    <option value={5}>5 筆</option>
                    <option value={10}>10 筆</option>
                    <option value={20}>20 筆</option>
                    <option value={50}>50 筆</option>
                  </select>
                </div>
                <button 
                  onClick={fetchSavedCards}
                  disabled={isLoading}
                  className="p-2 bg-white border border-gray-200 rounded-lg text-gray-500 hover:text-[#1152d4] transition-colors disabled:opacity-50"
                  title="重新整理"
                >
                  <Loader2 className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <span className="px-3 py-1.5 bg-[#1152d4] text-white rounded-lg text-xs font-bold shadow-sm">
                  共 {savedCards.length} 筆
                </span>
              </div>
            </div>

            {isLoading ? (
              <div className="bg-white rounded-2xl p-20 flex flex-col items-center justify-center text-center border border-gray-100">
                <Loader2 className="w-12 h-12 text-[#1152d4] animate-spin mb-4" />
                <p className="text-gray-500 font-medium">正在從 AppSheet 載入資料...</p>
              </div>
            ) : savedCards.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-20 flex flex-col items-center justify-center text-center">
                <Database className="w-12 h-12 text-gray-300 mb-4" />
                <p className="text-gray-500 font-medium text-lg">尚無客戶紀錄</p>
                <p className="text-gray-400 mt-2">請返回辨識頁面新增名片資料</p>
                <button
                  onClick={() => setView('recognition')}
                  className="mt-6 px-6 py-2.5 bg-[#1152d4] text-white rounded-xl font-bold hover:bg-[#0d41a8] transition-all"
                >
                  前往新增名片
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {savedCards
                    .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                    .map(card => (
                    <div key={card.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 hover:border-[#1152d4] transition-all group relative">
                      <div className="space-y-2">
                        {/* Company Name on Top */}
                        <div className="flex items-center gap-2 text-[11px] text-gray-500 font-medium">
                          <span className={`px-1.5 py-0.5 text-[8px] font-bold rounded uppercase shrink-0 ${
                            card.category === '客戶' ? 'bg-blue-50 text-blue-600' :
                            card.category === '廠商' ? 'bg-purple-50 text-purple-600' :
                            'bg-gray-50 text-gray-600'
                          }`}>
                            {card.category}
                          </span>
                          <Building2 className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                          <span className="truncate">{card.companyName || '公司名稱未填'}</span>
                        </div>
                        
                        {/* Name and Job Title */}
                        <div className="flex items-baseline gap-2">
                          <h3 className="font-bold text-gray-900 text-sm">{card.name || '未命名'}</h3>
                          <span className="text-[10px] text-gray-400 font-medium">{card.jobTitle || '職稱未填'}</span>
                        </div>

                        {/* Phone Number in Blue */}
                        {card.mobilePhone && (
                          <div className="flex items-center gap-1.5 text-[11px] text-[#1152d4] font-bold">
                            <Smartphone className="w-3.5 h-3.5 shrink-0" />
                            <span>{card.mobilePhone}</span>
                          </div>
                        )}

                        {/* Other Info */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 border-t border-gray-50">
                          {card.email && (
                            <div className="flex items-center gap-1 text-[10px] text-gray-400">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[120px]">{card.email}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <button className="absolute top-4 right-4 p-1.5 text-gray-300 hover:text-[#1152d4] transition-colors opacity-0 group-hover:opacity-100">
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Pagination Controls */}
                {savedCards.length > itemsPerPage && (
                  <div className="flex items-center justify-between bg-white px-6 py-4 rounded-2xl border border-gray-100 shadow-sm">
                    <p className="text-xs text-gray-500">
                      顯示第 <span className="font-bold text-gray-800">{(currentPage - 1) * itemsPerPage + 1}</span> 到 <span className="font-bold text-gray-800">{Math.min(currentPage * itemsPerPage, savedCards.length)}</span> 筆，共 <span className="font-bold text-gray-800">{savedCards.length}</span> 筆
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      
                      <div className="flex items-center gap-1">
                        {Array.from({ length: Math.ceil(savedCards.length / itemsPerPage) }, (_, i) => i + 1)
                          .filter(page => {
                            const totalPages = Math.ceil(savedCards.length / itemsPerPage);
                            if (totalPages <= 5) return true;
                            return Math.abs(page - currentPage) <= 1 || page === 1 || page === totalPages;
                          })
                          .map((page, index, array) => (
                            <React.Fragment key={page}>
                              {index > 0 && array[index - 1] !== page - 1 && (
                                <span className="text-gray-300 px-1">...</span>
                              )}
                              <button
                                onClick={() => setCurrentPage(page)}
                                className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                                  currentPage === page 
                                    ? 'bg-[#1152d4] text-white shadow-md' 
                                    : 'text-gray-500 hover:bg-gray-50 border border-transparent hover:border-gray-200'
                                }`}
                              >
                                {page}
                              </button>
                            </React.Fragment>
                          ))}
                      </div>

                      <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(savedCards.length / itemsPerPage)))}
                        disabled={currentPage === Math.ceil(savedCards.length / itemsPerPage)}
                        className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Background Decoration */}
      <div className="fixed top-0 right-0 -z-10 w-64 h-64 bg-[#1152d4]/5 rounded-full blur-3xl opacity-50 pointer-events-none"></div>
      <div className="fixed bottom-0 left-0 -z-10 w-64 h-64 bg-[#1152d4]/5 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

      {/* Alert Modal */}
      {alertModal.show && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-xs shadow-2xl overflow-hidden animate-in zoom-in duration-200">
            <div className={`p-6 flex flex-col items-center text-center gap-4`}>
              <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
                alertModal.type === 'success' ? 'bg-green-50 text-green-500' : 
                alertModal.type === 'error' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-500'
              }`}>
                {alertModal.type === 'success' ? <CheckSquare className="w-8 h-8" /> : 
                 alertModal.type === 'error' ? <X className="w-8 h-8" /> : <Bell className="w-8 h-8" />}
              </div>
              <div>
                <h3 className="font-bold text-lg text-gray-900">{alertModal.title}</h3>
                <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">{alertModal.message}</p>
              </div>
              <button 
                onClick={() => setAlertModal(prev => ({ ...prev, show: false }))}
                className={`w-full py-3 rounded-xl font-bold transition-all shadow-md ${
                  alertModal.type === 'success' ? 'bg-green-500 hover:bg-green-600 text-white' : 
                  alertModal.type === 'error' ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-amber-500 hover:bg-amber-600 text-white'
                }`}
              >
                確定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#1152d4]" />
                設定選項
              </h3>
              <button 
                onClick={() => setShowSettings(false)}
                className="p-1 hover:bg-gray-200 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">1. 銓宏官網</label>
                <input 
                  type="text" 
                  value={brandUrls.website}
                  onChange={(e) => setBrandUrls(prev => ({ ...prev, website: e.target.value }))}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#1152d4] outline-none"
                  placeholder="chuanhung.com"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">2. Facebook</label>
                <input 
                  type="text" 
                  value={brandUrls.facebook}
                  onChange={(e) => setBrandUrls(prev => ({ ...prev, facebook: e.target.value }))}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#1152d4] outline-none"
                  placeholder="facebook.com/..."
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">3. IG</label>
                <input 
                  type="text" 
                  value={brandUrls.instagram}
                  onChange={(e) => setBrandUrls(prev => ({ ...prev, instagram: e.target.value }))}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#1152d4] outline-none"
                  placeholder="instagram.com/..."
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">4. Threads</label>
                <input 
                  type="text" 
                  value={brandUrls.threads}
                  onChange={(e) => setBrandUrls(prev => ({ ...prev, threads: e.target.value }))}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#1152d4] outline-none"
                  placeholder="threads.net/..."
                />
              </div>
              <button 
                onClick={() => saveBrandUrls(brandUrls)}
                className="w-full py-3 bg-[#1152d4] text-white rounded-xl font-bold hover:bg-[#0d41a8] transition-all shadow-md mt-2"
              >
                儲存設定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

  );
}

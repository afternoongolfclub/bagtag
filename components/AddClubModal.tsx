
import React, { useState, useRef } from 'react';
import { Club, ClubType, ClubStatus, AIScanResult, Shaft } from '../types.ts';
import { X, Camera, Loader2, Sparkles, Receipt, Database, LayoutGrid, Plus, ArrowUp } from 'lucide-react';
import { analyzeClubImage, analyzeReceiptImage, searchClubDatabase } from '../services/aiService.ts';
import { compressImage } from '../lib/imageUtils.ts';
import { HOSEL_SYSTEMS, canHaveHosel, detectHoselSystem, getHoselSystemKey } from '../services/hoselData.ts';

const FLEX_OPTIONS: [string, string][] = [['X', 'X-Stiff'], ['S', 'Stiff'], ['R', 'Regular'], ['A', 'Senior'], ['L', 'Ladies']];

interface AddClubModalProps {
  onClose: () => void;
  onSave: (club: Club) => void;
  initialData?: Club;
}

const IRON_ORDER = ['2', '3', '4', '5', '6', '7', '8', '9', 'PW', 'AW', 'GW', 'SW', 'LW'];

const GOLF_BRANDS = [
  'Callaway', 'TaylorMade', 'Titleist', 'Ping', 'Cobra', 'Cleveland',
  'Mizuno', 'Wilson', 'Srixon', 'Bridgestone', 'PXG', 'Tour Edge',
  'Honma', 'Miura', 'Adams', 'Ben Hogan', 'Acushnet', 'MacGregor',
  'Tommy Armour', 'Lynx', 'Odyssey', 'Scotty Cameron', 'Bettinardi',
  'Yes! Golf', 'Evnroll', 'SeeMore', 'L.A.B. Golf', 'Vokey', 'Artisan',
  'Fourteen', 'Other'
];

const AddClubModal: React.FC<AddClubModalProps> = ({ onClose, onSave, initialData }) => {
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  const [type, setType] = useState<ClubType>(initialData?.type || ClubType.DRIVER);
  const [status, setStatus] = useState<ClubStatus>(initialData?.status || ClubStatus.BAG);
  const [brand, setBrand] = useState(initialData?.brand || '');
  const [brandIsCustom, setBrandIsCustom] = useState(
    !!initialData?.brand && !GOLF_BRANDS.slice(0, -1).includes(initialData.brand)
  );
  const [model, setModel] = useState(initialData?.model || '');
  const [loft, setLoft] = useState(initialData?.loft || '');
  const [isSet, setIsSet] = useState<boolean>(!!initialData?.setComposition && initialData.setComposition.length > 0);
  const [composition, setComposition] = useState<string[]>(initialData?.setComposition || []);
  const [ironNumber, setIronNumber] = useState(initialData?.ironNumber || '');
  const [hoselSystem, setHoselSystem] = useState(initialData?.hoselSystem || '');
  const [shaftMakeModel, setShaftMakeModel] = useState(initialData?.shaftMakeModel || '');
  const [shaftStiffness, setShaftStiffness] = useState(initialData?.shaftStiffness || '');
  const [extraShafts, setExtraShafts] = useState<Shaft[]>(initialData?.extraShafts || []);

  const updateExtraShaft = (index: number, changes: Partial<Shaft>) =>
    setExtraShafts(prev => prev.map((s, i) => (i === index ? { ...s, ...changes } : s)));
  const removeExtraShaft = (index: number) => setExtraShafts(prev => prev.filter((_, i) => i !== index));
  // Swap a spare with the installed shaft
  const installExtraShaft = (index: number) => {
    const spare = extraShafts[index];
    setExtraShafts(prev => prev.map((s, i) =>
      i === index ? { makeModel: shaftMakeModel, stiffness: shaftStiffness || undefined } : s,
    ).filter(s => s.makeModel.trim()));
    setShaftMakeModel(spare.makeModel);
    setShaftStiffness(spare.stiffness || '');
  };
  const [price, setPrice] = useState(initialData?.price ? initialData.price.toString() : '');
  const [purchaseDate, setPurchaseDate] = useState(initialData?.purchaseDate || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(initialData?.photoUrl);
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>(initialData?.receiptUrl);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);
  
  const isAccessory = type === ClubType.ACCESSORY;
  const isIron = type === ClubType.IRON;

  const toggleIronSelection = (iron: string) => {
    setComposition(prev => 
      prev.includes(iron) ? prev.filter(i => i !== iron) : [...prev, iron]
    );
  };

  const handleDatabaseSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    setAiStatus('Searching...');
    try {
      const result: AIScanResult = await searchClubDatabase(searchQuery);
      if (result.brand) {
        setBrand(result.brand);
        setBrandIsCustom(!GOLF_BRANDS.slice(0, -1).includes(result.brand));
      }
      if (result.model) setModel(result.model);
      if (result.type) setType(result.type);
      if (result.loft) setLoft(result.loft);
      setAiStatus('Result found!');
    } catch (err) { setAiStatus(err instanceof Error ? err.message : 'Not found.'); }
    finally { setLoading(false); }
  };

  const handleClubPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setAiStatus('Saving Photo...');
    try {
      setPhotoUrl(await compressImage(file, 800));
    } catch (err) {
      console.error('Photo save error:', err);
      setAiStatus("Couldn't read that photo. Try a JPG or PNG.");
      setLoading(false);
      return;
    }
    setAiStatus('Scanning Photo...');
    try {
      // Send a resized JPEG: phone photos can exceed the AI's 5 MB image limit
      const scan = await compressImage(file, 1568);
      const result: AIScanResult = await analyzeClubImage(scan.split(',')[1], 'image/jpeg');
      if (result.brand) {
        setBrand(result.brand);
        setBrandIsCustom(!GOLF_BRANDS.slice(0, -1).includes(result.brand));
      }
      if (result.model) setModel(result.model);
      if (result.type) setType(result.type);
      setAiStatus('AI analysis complete!');
    } catch (err) { setAiStatus(`Photo saved. ${err instanceof Error ? err.message : 'AI scan failed.'}`); }
    finally { setLoading(false); }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setAiStatus('Saving Receipt...');
    try {
      // Receipts get more pixels so the text stays readable
      setReceiptUrl(await compressImage(file, 1400));
    } catch (err) {
      console.error('Receipt save error:', err);
      setAiStatus("Couldn't read that receipt. Try a JPG or PNG.");
      setLoading(false);
      return;
    }
    setAiStatus('Scanning Receipt...');
    try {
      const scan = await compressImage(file, 1568);
      const result: AIScanResult = await analyzeReceiptImage(scan.split(',')[1], 'image/jpeg');
      if (result.price) setPrice(result.price.toString());
      if (result.purchaseDate) setPurchaseDate(result.purchaseDate);
      setAiStatus('Receipt details found!');
    } catch (err) { setAiStatus(`Receipt saved. ${err instanceof Error ? err.message : 'AI scan failed.'}`); }
    finally { setLoading(false); }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalComposition = (isIron && isSet) 
      ? composition.sort((a, b) => IRON_ORDER.indexOf(a) - IRON_ORDER.indexOf(b)) 
      : undefined;

    // Sanitize values: Empty strings should be null for the database
    const club: Club = {
      id: initialData?.id || '',
      dateAdded: initialData?.dateAdded || Date.now(),
      type, brand, model,
      loft: (isAccessory || (isIron && isSet) || !loft) ? undefined : loft,
      setComposition: finalComposition && finalComposition.length > 0 ? finalComposition : undefined,
      ironNumber: (isIron && !isSet && ironNumber) ? ironNumber : undefined,
      shaftMakeModel: (isAccessory || !shaftMakeModel) ? undefined : shaftMakeModel,
      shaftStiffness: (isAccessory || !shaftStiffness) ? undefined : shaftStiffness,
      extraShafts: isAccessory ? undefined : (() => {
        const kept = extraShafts
          .filter(s => s.makeModel.trim())
          .map(s => ({ makeModel: s.makeModel.trim(), ...(s.stiffness ? { stiffness: s.stiffness } : {}) }));
        return kept.length > 0 ? kept : undefined;
      })(),
      price: price ? parseFloat(price) : undefined,
      purchaseDate: purchaseDate || undefined,
      notes: notes || undefined,
      photoUrl, receiptUrl, status,
      launchData: initialData?.launchData,
      tradeInLow: initialData?.tradeInLow,
      tradeInHigh: initialData?.tradeInHigh,
      lastTradeInCheck: initialData?.lastTradeInCheck,
      disposition: initialData?.disposition,
      soldPrice: initialData?.soldPrice,
      soldDate: initialData?.soldDate,
      tradedFor: initialData?.tradedFor,
      pendingTransferId: initialData?.pendingTransferId,
      pendingTransferTo: initialData?.pendingTransferTo,
      hoselSystem: canHaveHosel(type) && hoselSystem ? hoselSystem : undefined,
    };
    // Keep the saved hosel position only if the club still uses the same chart
    const sameChart = !!initialData && getHoselSystemKey(initialData) === getHoselSystemKey(club);
    onSave({ ...club, hoselSetting: sameChart ? initialData?.hoselSetting : undefined });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-slate-800">{initialData ? "Edit Equipment" : "Add Equipment"}</h2>
            <button onClick={onClose} className="text-slate-400 p-1 hover:bg-slate-100 rounded-full transition-colors"><X size={24} /></button>
          </div>

          {aiStatus && (
            <div className={`mb-6 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 border shadow-sm ${loading ? 'bg-indigo-50 text-indigo-700 border-indigo-100' : 'bg-green-50 text-green-700 border-green-100'}`}>
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {aiStatus}
            </div>
          )}

          <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <Database size={14} className="text-emerald-600"/> Quick Catalog Search
            </h3>
            <div className="flex gap-2">
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleDatabaseSearch(e)} placeholder="e.g. TaylorMade Stealth 2" className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-1 focus:ring-emerald-500" />
              <button type="button" onClick={handleDatabaseSearch} disabled={loading || !searchQuery.trim()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors disabled:opacity-50">Find</button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div onClick={() => fileInputRef.current?.click()} className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer h-36 transition-all ${photoUrl ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 hover:border-emerald-400 hover:bg-slate-50'}`}>
                <input type="file" ref={fileInputRef} onChange={handleClubPhotoUpload} accept="image/*" className="hidden" />
                {photoUrl ? <img src={photoUrl} className="h-full w-full object-contain" alt="Preview" /> : <div className="text-center"><Camera size={24} className="text-slate-400 mb-1 mx-auto" /><span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Club Photo</span></div>}
              </div>
              <div onClick={() => receiptInputRef.current?.click()} className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer h-36 transition-all ${receiptUrl ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'}`}>
                <input type="file" ref={receiptInputRef} onChange={handleReceiptUpload} accept="image/*" className="hidden" />
                {receiptUrl ? <img src={receiptUrl} className="h-full w-full object-contain" alt="Preview" /> : <div className="text-center"><Receipt size={24} className="text-slate-400 mb-1 mx-auto" /><span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Receipt / Invoice</span></div>}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {Object.values(ClubType).map(t => (
                  <button key={t} type="button" onClick={() => { setType(t); if (t !== ClubType.IRON) setIsSet(false); }} className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition-all border ${type === t ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-slate-500 border-slate-200'}`}>{t}</button>
                ))}
              </div>

              {isIron && (
                <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100 animate-in fade-in slide-in-from-top-2">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2"><LayoutGrid size={16} className="text-emerald-600" /><span className="text-xs font-bold text-emerald-900">Set Configuration</span></div>
                    <div className="flex bg-white p-1 rounded-lg border border-emerald-200">
                      <button type="button" onClick={() => setIsSet(false)} className={`px-3 py-1 text-[9px] font-bold rounded uppercase ${!isSet ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}>Single</button>
                      <button type="button" onClick={() => setIsSet(true)} className={`px-3 py-1 text-[9px] font-bold rounded uppercase ${isSet ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}>Set</button>
                    </div>
                  </div>
                  {!isSet && (
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                      {IRON_ORDER.map(iron => (
                        <button key={iron} type="button" onClick={() => setIronNumber(ironNumber === iron ? '' : iron)} className={`py-1.5 text-[10px] font-bold rounded-lg border transition-all ${ironNumber === iron ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-white border-emerald-100 text-emerald-600'}`}>{iron}</button>
                      ))}
                    </div>
                  )}
                  {isSet && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                        {IRON_ORDER.map(iron => (
                          <button key={iron} type="button" onClick={() => toggleIronSelection(iron)} className={`py-1.5 text-[10px] font-bold rounded-lg border transition-all ${composition.includes(iron) ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-white border-emerald-100 text-emerald-600'}`}>{iron}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {canHaveHosel(type) && (
                <div className="mt-3">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Adjustable Hosel</label>
                  <select value={hoselSystem} onChange={(e) => setHoselSystem(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
                    <option value="">
                      {(() => {
                        const key = detectHoselSystem({ brand, model, type });
                        return key ? `Auto-detect (${HOSEL_SYSTEMS[key].name})` : 'Auto-detect (no chart matched)';
                      })()}
                    </option>
                    {Object.entries(HOSEL_SYSTEMS).map(([key, sys]) => <option key={key} value={key}>{sys.name}</option>)}
                    <option value="none">Not adjustable</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Brand</label>
                <select
                  value={brandIsCustom ? 'Other' : brand}
                  onChange={(e) => {
                    if (e.target.value === 'Other') {
                      setBrandIsCustom(true);
                      setBrand('');
                    } else {
                      setBrandIsCustom(false);
                      setBrand(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  required={!brandIsCustom}
                >
                  <option value="">Select brand...</option>
                  {GOLF_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
                {brandIsCustom && (
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm mt-2"
                    placeholder="Enter brand name"
                    required
                    autoFocus
                  />
                )}
              </div>
              <div className="col-span-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Model</label>
                <input type="text" required value={model} onChange={(e) => setModel(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g. T200" />
              </div>
              
              {!isAccessory && !(isIron && isSet) && (
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Loft (°)</label>
                  <input type="text" value={loft} onChange={(e) => setLoft(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g. 56" />
                </div>
              )}

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Price ($)</label>
                <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="0.00" />
              </div>
              
              <div className={isAccessory ? 'col-span-2' : ''}>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Purchase Date</label>
                <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>

              {!isAccessory && (
                <>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Shaft</label>
                    <input type="text" value={shaftMakeModel} onChange={(e) => setShaftMakeModel(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Model" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Flex</label>
                    <select value={shaftStiffness} onChange={(e) => setShaftStiffness(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
                      <option value="">Select</option>
                      {FLEX_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 space-y-2">
                    {extraShafts.length > 0 && (
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Additional Shafts</label>
                    )}
                    {extraShafts.map((s, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input type="text" value={s.makeModel} onChange={(e) => updateExtraShaft(i, { makeModel: e.target.value })} className="flex-1 min-w-0 px-3 py-2 border rounded-lg text-sm" placeholder="Shaft model" />
                        <select value={s.stiffness || ''} onChange={(e) => updateExtraShaft(i, { stiffness: e.target.value || undefined })} className="w-24 px-2 py-2 border rounded-lg text-sm">
                          <option value="">Flex</option>
                          {FLEX_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                        </select>
                        <button type="button" onClick={() => installExtraShaft(i)} disabled={!s.makeModel.trim()} title="Make this the installed shaft" className="p-2 text-slate-400 hover:text-emerald-600 disabled:opacity-30"><ArrowUp size={16} /></button>
                        <button type="button" onClick={() => removeExtraShaft(i)} title="Remove shaft" className="p-2 text-slate-400 hover:text-red-500"><X size={16} /></button>
                      </div>
                    ))}
                    <button type="button" onClick={() => setExtraShafts(prev => [...prev, { makeModel: '' }])} className="flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700">
                      <Plus size={14} /> Add Another Shaft
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="pt-4 flex items-center justify-between border-t border-slate-100">
               <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                  <button type="button" onClick={() => setStatus(ClubStatus.BAG)} className={`px-3 py-1 text-[9px] font-bold rounded uppercase transition-all ${status === ClubStatus.BAG ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400'}`}>Bag</button>
                  <button type="button" onClick={() => setStatus(ClubStatus.LOCKER)} className={`px-3 py-1 text-[9px] font-bold rounded uppercase transition-all ${status === ClubStatus.LOCKER ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400'}`}>Locker</button>
               </div>
               <div className="flex gap-3">
                <button type="button" onClick={onClose} className="text-sm font-bold text-slate-400 px-4">Cancel</button>
                <button type="submit" className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all">Save Club</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddClubModal;

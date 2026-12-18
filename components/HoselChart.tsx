import React, { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal, ExternalLink } from 'lucide-react';
import { Club } from '../types.ts';
import { HOSEL_SYSTEMS, HOSEL_CHART_SITE, getHoselSystemKey, fmtLoftChange, fmtLie, fmtFace, fmtLoft } from '../services/hoselData.ts';

interface HoselChartProps {
  club: Club;
  onUpdate?: (club: Club) => void;
  readOnly?: boolean;
}

const HoselChart: React.FC<HoselChartProps> = ({ club, onUpdate, readOnly = false }) => {
  const [open, setOpen] = useState(false);
  const systemKey = getHoselSystemKey(club);
  if (!systemKey) return null;
  const system = HOSEL_SYSTEMS[systemKey];

  const statedLoft = parseFloat(club.loft ?? '');
  const hasLoft = !isNaN(statedLoft);
  const current = system.positions.find(p => p.code === club.hoselSetting);
  const hasFace = system.positions.some(p => p.face !== undefined);
  const canSelect = !readOnly && !!onUpdate;

  const loftText = (delta: number) => (hasLoft ? fmtLoft(statedLoft + delta) : fmtLoftChange(delta));

  const selectSetting = (code: string) => {
    if (!canSelect) return;
    onUpdate!({ ...club, hoselSetting: club.hoselSetting === code ? undefined : code });
  };

  return (
    <div className="border-t border-slate-100">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-2 flex items-center justify-between hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-slate-500 min-w-0">
          <SlidersHorizontal size={14} className={current ? 'text-emerald-500' : 'text-slate-300'} />
          <span className="shrink-0">Hosel</span>
          <span className="normal-case font-semibold text-slate-400 truncate">
            {current
              ? `${current.code}${hasLoft ? ` · ${fmtLoft(statedLoft + current.loft)}` : ''}`
              : system.name}
          </span>
        </div>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div className="bg-slate-50 p-4 border-t border-slate-100 space-y-3">
          <div>
            <h4 className="text-xs font-bold text-slate-800">{system.name}</h4>
            <p className="text-[10px] text-slate-500">{system.tagline}</p>
            {canSelect && <p className="text-[10px] text-emerald-700 font-semibold mt-1">Tap a row to save your current setting.</p>}
          </div>

          <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-[11px]">
              <thead className="sticky top-0 bg-slate-100 text-[9px] uppercase text-slate-500">
                <tr>
                  <th className="text-left font-bold px-2 py-1.5">Setting</th>
                  <th className="text-left font-bold px-2 py-1.5">Loft</th>
                  <th className="text-left font-bold px-2 py-1.5">Lie{system.lieApprox ? '*' : ''}</th>
                  {hasFace && <th className="text-left font-bold px-2 py-1.5">Face</th>}
                </tr>
              </thead>
              <tbody>
                {system.positions.map(p => {
                  const isCurrent = p.code === club.hoselSetting;
                  const isNeutral = p.code === system.neutral;
                  return (
                    <tr
                      key={p.code}
                      onClick={() => selectSetting(p.code)}
                      className={`border-t border-slate-100 ${canSelect ? 'cursor-pointer hover:bg-emerald-50' : ''} ${isCurrent ? 'bg-emerald-100 font-bold' : ''}`}
                    >
                      <td className="px-2 py-1.5 font-bold text-slate-800 whitespace-nowrap">
                        {p.code}
                        {isNeutral && <span className="ml-1 text-[8px] font-bold uppercase text-slate-400">std</span>}
                        {isCurrent && <span className="ml-1 text-[8px] font-bold uppercase text-emerald-700">yours</span>}
                      </td>
                      <td className={`px-2 py-1.5 whitespace-nowrap ${p.loft > 0 ? 'text-orange-600' : p.loft < 0 ? 'text-blue-600' : 'text-slate-700'}`}>
                        {loftText(p.loft)}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">{fmtLie(p.lie)}</td>
                      {hasFace && <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">{fmtFace(p.face, p.faceApprox)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!hasLoft && <p className="text-[10px] text-slate-500 italic">Add the club's loft (Edit) to see actual lofts instead of changes.</p>}
          {system.lieApprox && <p className="text-[10px] text-slate-500">* The maker publishes lie only as neutral, flat or draw; degrees are approximate.</p>}
          <p className="text-[10px] text-slate-600"><span className="font-bold">How to adjust:</span> {system.howTo}</p>
          <p className="text-[10px] text-slate-500">{system.handNote}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <a href={system.source.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline">
              <ExternalLink size={10} /> Source
            </a>
            <a href={HOSEL_CHART_SITE} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline">
              <ExternalLink size={10} /> Full hosel charts
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

export default HoselChart;

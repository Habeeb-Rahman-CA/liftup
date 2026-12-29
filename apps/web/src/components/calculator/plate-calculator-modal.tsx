'use client';

import React, { useState } from 'react';
import { Calculator, Check, Dumbbell } from 'lucide-react';
import { Modal, Button, SegmentedTabs } from '@/components/ui';

interface PlateCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyWeight?: (_weight: number) => void;
  initialWeight?: number;
}

type CalculatorMode = 'BARBELL' | 'DUMBBELL';

const BARBELL_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
const DUMBBELL_PLATES_KG = [10, 5, 2.5, 1.25, 0.5];

const PLATE_COLORS: Record<number, string> = {
  25: 'bg-red-600 border-red-500 text-white',
  20: 'bg-blue-600 border-blue-500 text-white',
  15: 'bg-amber-500 border-amber-400 text-zinc-950',
  10: 'bg-emerald-600 border-emerald-500 text-white',
  5: 'bg-zinc-200 border-zinc-100 text-zinc-950',
  2.5: 'bg-zinc-700 border-zinc-600 text-zinc-100',
  1.25: 'bg-zinc-800 border-zinc-700 text-zinc-300',
  0.5: 'bg-zinc-900 border-zinc-700 text-zinc-400',
};

const PLATE_HEIGHTS: Record<number, string> = {
  25: 'h-24 sm:h-26',
  20: 'h-22 sm:h-24',
  15: 'h-20 sm:h-22',
  10: 'h-16 sm:h-18',
  5: 'h-14 sm:h-16',
  2.5: 'h-12 sm:h-14',
  1.25: 'h-10 sm:h-12',
  0.5: 'h-8 sm:h-10',
};

function computePlatesPerSide(totalWeight: number, baseWeight: number, availablePlates: number[]) {
  let weightPerSide = Math.max(0, (totalWeight - baseWeight) / 2);
  const plates: { weight: number; count: number }[] = [];

  for (const plate of availablePlates) {
    const count = Math.floor((weightPerSide + 1e-6) / plate);
    if (count > 0) {
      plates.push({ weight: plate, count });
      weightPerSide = Math.max(0, weightPerSide - count * plate);
    }
  }

  const totalCalculated = baseWeight + plates.reduce((acc, p) => acc + p.weight * p.count, 0) * 2;
  const remainder = Math.max(0, Number((totalWeight - totalCalculated).toFixed(2)));

  return { plates, totalCalculated, remainder };
}

export function PlateCalculatorModal({
  isOpen,
  onClose,
  onApplyWeight,
  initialWeight = 60,
}: PlateCalculatorModalProps) {
  const [mode, setMode] = useState<CalculatorMode>('BARBELL');

  // Barbell state
  const [targetWeight, setTargetWeight] = useState<number>(initialWeight);
  const [barWeight, setBarWeight] = useState<number>(20);

  // Dumbbell state
  const [perDumbbellWeight, setPerDumbbellWeight] = useState<number>(
    initialWeight > 0 && initialWeight <= 40 ? initialWeight : 12.5,
  );
  const [dumbbellCount, setDumbbellCount] = useState<1 | 2>(2);
  const [dbHandleWeight, setDbHandleWeight] = useState<number>(0); // 0 = fixed dumbbell

  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen && initialWeight > 0) {
      setTargetWeight(initialWeight);
      setPerDumbbellWeight(initialWeight <= 50 ? initialWeight : 12.5);
    }
  }

  const barbellCalc = computePlatesPerSide(targetWeight, barWeight, BARBELL_PLATES_KG);
  const dbCalc = computePlatesPerSide(perDumbbellWeight, dbHandleWeight, DUMBBELL_PLATES_KG);
  const totalDumbbellLoad = Number((perDumbbellWeight * dumbbellCount).toFixed(2));

  const BARBELL_PRESETS = [40, 60, 80, 100, 120, 140];
  const DUMBBELL_PRESETS = [5, 7.5, 10, 12.5, 15, 17.5, 20, 25, 30];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title="Weight Calculator"
      subtitle={mode === 'BARBELL' ? 'Plates per side on barbell' : 'Fixed or adjustable dumbbells'}
      icon={<Calculator className="h-4 w-4" />}
    >
      <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
        {/* Equipment Mode Switcher */}
        <SegmentedTabs<CalculatorMode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'BARBELL', label: 'Barbell', icon: <Calculator className="h-3.5 w-3.5" /> },
            { value: 'DUMBBELL', label: 'Dumbbell', icon: <Dumbbell className="h-3.5 w-3.5" /> },
          ]}
        />

        {mode === 'BARBELL' ? (
          <>
            {/* Barbell Weight Input & Bar Weight */}
            <div className="flex items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <label className="text-[11px] font-mono font-medium text-zinc-400 block mb-1">
                  TARGET TOTAL (KG)
                </label>
                <input
                  type="number"
                  step="2.5"
                  min="0"
                  value={targetWeight || ''}
                  onChange={e => setTargetWeight(parseFloat(e.target.value) || 0)}
                  className="w-full h-11 bg-zinc-900 border border-zinc-800 rounded-xl px-3 font-mono font-bold text-xl text-zinc-100 text-center focus-visible:outline-none focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                />
              </div>

              <div className="shrink-0">
                <label className="text-[11px] font-mono font-medium text-zinc-400 block mb-1">
                  BAR
                </label>
                <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 h-11">
                  {[20, 15, 10].map(w => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setBarWeight(w)}
                      className={`px-2.5 h-full rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer touch-manipulation ${
                        barWeight === w
                          ? 'bg-emerald-900 border border-emerald-700 text-emerald-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {w}kg
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Barbell Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {BARBELL_PRESETS.map(weight => (
                <button
                  key={weight}
                  type="button"
                  onClick={() => setTargetWeight(weight)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer touch-manipulation ${
                    targetWeight === weight
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {weight}kg
                </button>
              ))}
            </div>

            {/* Visual Barbell Display */}
            <div className="bg-zinc-900/90 rounded-2xl border border-zinc-800/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-400">PER SIDE</span>
                <span className="text-emerald-400 font-bold">
                  {barbellCalc.plates.length > 0
                    ? `${((barbellCalc.totalCalculated - barWeight) / 2).toFixed(1)}kg / side`
                    : 'No plates'}
                </span>
              </div>

              <div className="flex items-center justify-center h-28 bg-zinc-950 rounded-xl border border-zinc-800/60 overflow-x-auto px-4 relative">
                <div className="absolute inset-x-0 h-3.5 bg-gradient-to-r from-zinc-700 via-zinc-400 to-zinc-700 shadow-inner z-0" />
                <div className="h-18 w-2.5 bg-zinc-400 rounded-sm shadow-md z-10 mr-1 border border-zinc-300" />
                <div className="flex items-center gap-1 z-10">
                  {barbellCalc.plates.flatMap((p, pIdx) =>
                    Array.from({ length: p.count }).map((_, cIdx) => (
                      <div
                        key={`${pIdx}-${cIdx}`}
                        className={`w-5 sm:w-6 ${PLATE_HEIGHTS[p.weight]} ${
                          PLATE_COLORS[p.weight]
                        } rounded-md border flex items-center justify-center font-mono font-black text-[10px] shadow-md`}
                      >
                        <span className="-rotate-90">{p.weight}</span>
                      </div>
                    )),
                  )}
                  {barbellCalc.plates.length === 0 && (
                    <span className="text-xs text-zinc-500 font-mono z-10 px-3 bg-zinc-950/85 rounded py-1">
                      Empty bar ({barWeight}kg)
                    </span>
                  )}
                </div>
              </div>

              {barbellCalc.plates.length > 0 && (
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {barbellCalc.plates.map((p, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono font-semibold text-zinc-200"
                    >
                      {p.count}× <span className="text-emerald-400">{p.weight}kg</span>
                    </span>
                  ))}
                </div>
              )}

              {barbellCalc.remainder > 0 && (
                <p className="text-[11px] font-mono text-amber-400 text-center">
                  {barbellCalc.remainder.toFixed(2)}kg remaining with standard plates
                </p>
              )}
            </div>

            {/* Barbell Footer Actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1 bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800 h-9 rounded-xl text-xs"
              >
                Close
              </Button>
              {onApplyWeight && (
                <Button
                  type="button"
                  onClick={() => {
                    onApplyWeight(targetWeight);
                    onClose();
                  }}
                  className="flex-1 bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 font-semibold h-9 rounded-xl text-xs gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Apply {targetWeight}kg</span>
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Dumbbell Weight Input & Single/Pair Toggle */}
            <div className="flex items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <label className="text-[11px] font-mono font-medium text-zinc-400 block mb-1">
                  PER DUMBBELL (KG)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={perDumbbellWeight || ''}
                  onChange={e => setPerDumbbellWeight(parseFloat(e.target.value) || 0)}
                  className="w-full h-11 bg-zinc-900 border border-zinc-800 rounded-xl px-3 font-mono font-bold text-xl text-zinc-100 text-center focus-visible:outline-none focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                />
              </div>

              <div className="shrink-0">
                <label className="text-[11px] font-mono font-medium text-zinc-400 block mb-1">
                  COUNT
                </label>
                <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 h-11">
                  {([1, 2] as const).map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setDumbbellCount(cnt)}
                      className={`px-3 h-full rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer touch-manipulation ${
                        dumbbellCount === cnt
                          ? 'bg-emerald-900 border border-emerald-700 text-emerald-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {cnt === 1 ? '1×' : '2× Pair'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Dumbbell Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {DUMBBELL_PRESETS.map(weight => (
                <button
                  key={weight}
                  type="button"
                  onClick={() => setPerDumbbellWeight(weight)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer touch-manipulation ${
                    perDumbbellWeight === weight
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {weight}kg
                </button>
              ))}
            </div>

            {/* Adjustable Handle Selector */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[11px] font-mono text-zinc-400">DUMBBELL TYPE</span>
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                {[
                  { value: 0, label: 'Fixed' },
                  { value: 2, label: '2kg Bar' },
                  { value: 2.5, label: '2.5kg Bar' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDbHandleWeight(opt.value)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-medium transition-colors cursor-pointer touch-manipulation ${
                      dbHandleWeight === opt.value
                        ? 'bg-emerald-900 border border-emerald-700 text-emerald-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dumbbell Breakdown Card */}
            <div className="bg-zinc-900/90 rounded-2xl border border-zinc-800/80 p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 text-center">
                  <p className="text-[10px] font-mono uppercase text-zinc-500">Per Hand</p>
                  <p className="text-base font-mono font-bold text-zinc-100 mt-0.5">
                    {perDumbbellWeight}kg
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 text-center">
                  <p className="text-[10px] font-mono uppercase text-zinc-500">
                    {dumbbellCount === 2 ? 'Total (Pair)' : 'Total (Single)'}
                  </p>
                  <p className="text-base font-mono font-bold text-emerald-400 mt-0.5">
                    {totalDumbbellLoad}kg
                  </p>
                </div>
              </div>

              {dbHandleWeight > 0 && (
                <>
                  <div className="flex items-center justify-between text-xs font-mono pt-1">
                    <span className="text-zinc-400">PLATES / SIDE (1 DB)</span>
                    <span className="text-emerald-400 font-bold">
                      {dbCalc.plates.length > 0
                        ? `${((dbCalc.totalCalculated - dbHandleWeight) / 2).toFixed(2)}kg / side`
                        : 'Handle only'}
                    </span>
                  </div>

                  {dbCalc.plates.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 justify-center">
                      {dbCalc.plates.map((p, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono font-semibold text-zinc-200"
                        >
                          {p.count}× <span className="text-emerald-400">{p.weight}kg</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 font-mono text-center py-1">
                      Empty handle ({dbHandleWeight}kg)
                    </p>
                  )}

                  {dbCalc.remainder > 0 && (
                    <p className="text-[11px] font-mono text-amber-400 text-center">
                      {dbCalc.remainder.toFixed(2)}kg remaining with standard plates
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Dumbbell Footer Actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
              {onApplyWeight ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      onApplyWeight(perDumbbellWeight);
                      onClose();
                    }}
                    className="flex-1 bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800 hover:text-emerald-300 font-medium h-9 rounded-xl text-xs gap-1"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Per DB ({perDumbbellWeight}kg)</span>
                  </Button>
                  {dumbbellCount === 2 && (
                    <Button
                      type="button"
                      onClick={() => {
                        onApplyWeight(totalDumbbellLoad);
                        onClose();
                      }}
                      className="flex-1 bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 font-semibold h-9 rounded-xl text-xs gap-1"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Total ({totalDumbbellLoad}kg)</span>
                    </Button>
                  )}
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="w-full bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800 h-9 rounded-xl text-xs"
                >
                  Close
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

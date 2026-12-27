import { useState } from 'react';
import Home from './components/Home';
import ReadingScreen from './components/ReadingScreen';
import SheetScreen from './components/SheetScreen';
import SettingsScreen from './components/SettingsScreen';
import InvoiceScreen from './components/InvoiceScreen';
import { useStorage } from './hooks/useStorage';
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export default function App() {
  const [data, setData] = useStorage();
  const [month, setMonth] = useState(thisMonth);
  const [screen, setScreen] = useState<{ id: string; view: 'read' | 'bill' } | null>(null);
  const go = (next: typeof screen) => { window.scrollTo(0, 0); setScreen(next); };
  const back = () => go(null);
  if (!screen) {
    return <Home data={data} apply={setData} month={month} setMonth={setMonth}
      onOpen={(id) => go({ id, view: data.bills[month]?.[id] ? 'bill' : 'read' })} />;
  }
  const { id, view } = screen;
  if (id === 'settings') return <SettingsScreen data={data} setData={setData} month={month} onBack={back} />;
  if (id === 'sheet') return <SheetScreen data={data} setData={setData} month={month} onBack={back} />;
  if (view === 'bill') return <InvoiceScreen data={data} setData={setData} roomId={id} month={month} onBack={back} onEdit={() => go({ id, view: 'read' })} />;
  return <ReadingScreen data={data} setData={setData} roomId={id} month={month} onBack={back} onSaved={() => go({ id, view: 'bill' })} />;
}

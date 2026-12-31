import { useEffect, useState } from 'react';
import Home from './components/Home';
import ReadingScreen from './components/ReadingScreen';
import SheetScreen from './components/SheetScreen';
import InvoiceScreen from './components/InvoiceScreen';
import SettingsScreen from './components/SettingsScreen';
import YearScreen from './components/YearScreen';
import StatsScreen from './components/StatsScreen';
import { useAutoSync } from './services/syncService';
import { useStorage } from './hooks/useStorage';
/** Gần ngày chốt của tháng sau (còn tối đa 7 ngày) thì mở luôn tháng sau */
const billingMonth = (closingDay: number) => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, closingDay);
  const d = next.getTime() - now.getTime() <= 7 * 86400000 ? next : now;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
type Screen = { id: string; view: 'read' | 'bill' } | null;
export default function App() {
  const [data, setData] = useStorage();
  const [month, setMonth] = useState(() => billingMonth(data.settings.closingDay));
  const [screen, setScreen] = useState<Screen>(null);
  const syncStatus = useAutoSync(data, setData);

  // Vuốt/nút quay lại của điện thoại đưa về Trang chủ thay vì thoát app
  useEffect(() => {
    const pop = (e: PopStateEvent) => setScreen(e.state?.screen ?? null);
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);
  const go = (next: Screen) => {
    if (!screen) history.pushState({ screen: next }, '');
    window.scrollTo(0, 0);
    setScreen(next);
  };
  const back = () => history.back();

  function view() {
    if (!screen) return <Home data={data} apply={setData} month={month} setMonth={setMonth}
      onOpen={(id) => go({ id, view: data.bills[month]?.[id] ? 'bill' : 'read' })} />;
    const { id, view } = screen;
    if (id === 'settings') return <SettingsScreen data={data} setData={setData} month={month} onBack={back}
      onYear={() => { history.pushState({ screen: { id: 'year', view: 'read' } }, ''); window.scrollTo(0, 0); setScreen({ id: 'year', view: 'read' }); }} />;
    if (id === 'year') return <YearScreen data={data} onBack={back} />;
    if (id === 'stats') return <StatsScreen data={data} setData={setData} onBack={back} />;
    if (id === 'sheet') return <SheetScreen data={data} setData={setData} month={month} onBack={back} />;
    if (view === 'bill' && data.bills[month]?.[id]) return <InvoiceScreen data={data} setData={setData} roomId={id} month={month} onBack={back} onEdit={() => go({ id, view: 'read' })} />;
    return <ReadingScreen data={data} setData={setData} roomId={id} month={month} onBack={back} onSaved={() => go({ id, view: 'bill' })} />;
  }
  return (
    <>
      {syncStatus && <p role="status" className="fixed inset-x-3 bottom-3 z-20 rounded-xl bg-amber-100 p-3 text-sm shadow-lg">{syncStatus}</p>}
      {view()}
    </>
  );
}

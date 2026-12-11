import { lazy, Suspense, useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { SiteLayout, SignInModal, Toast } from './components/SiteLayout'
import { useApp } from './context'
const HomePage = lazy(() => import('./pages/HomePage'))
const ExplorePage = lazy(() => import('./pages/ExplorePage'))
const ListingPage = lazy(() => import('./pages/ListingPage'))
const ListItemPage = lazy(() => import('./pages/ListItemPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'))
const SafetyPage = lazy(() => import('./pages/SafetyPage'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  return null
}

function NotFound() {
  const { openLogin } = useApp()
  return <div className="not-found container"><div className="not-found-mark">404</div><span className="eyebrow">NOT ON THIS SHELF</span><h1>Looks like this<br /><em>went for a walk.</em></h1><p>That page isn’t here. The good stuff is still around, though.</p><div className="not-found-actions"><Link to="/explore" className="button button-primary">Explore rentals <ArrowRight size={16} /></Link><Link to="/" className="button button-outline"><ArrowLeft size={15} /> Back home</Link><button className="not-found-signin" onClick={openLogin}>Need help?</button></div></div>
}

export default function App() {
  const location = useLocation()
  useEffect(() => { document.title = location.pathname.startsWith('/listing') ? 'Item details · RENTO' : location.pathname === '/explore' ? 'Explore rentals · RENTO' : 'RENTO — borrow what you need' }, [location.pathname])
  return <><ScrollToTop /><SiteLayout><Suspense fallback={<div className="detail-loading container"><span className="spinner" /> Opening the campus shelf…</div>}><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/explore" element={<ExplorePage />} />
    <Route path="/listing/:id" element={<ListingPage />} />
    <Route path="/list-item" element={<ListItemPage />} />
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/feedback" element={<FeedbackPage />} />
    <Route path="/safety" element={<SafetyPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes></Suspense></SiteLayout><SignInModal /><Toast /></>
}

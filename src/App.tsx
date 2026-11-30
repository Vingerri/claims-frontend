import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Bell, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, FilePlus2, FileText, LayoutDashboard, Menu, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, SlidersHorizontal, X } from 'lucide-react'
import { claimsApi } from './api/claims'
import type { Claim, ClaimCategory, ClaimStatus, CreateClaimInput, NotificationItem } from './types/claim'
import './styles.css'

const statusLabels: Record<ClaimStatus, string> = { new: 'Новые', review: 'На проверке', approved: 'Одобрено', rejected: 'Отклонено' }
const statusTone: Record<ClaimStatus, string> = { new: 'status-new', review: 'status-review', approved: 'status-approved', rejected: 'status-rejected' }
const categories: Array<ClaimCategory | 'Все категории'> = ['Все категории', 'Авто', 'Имущество', 'Здоровье']
type View = 'overview' | 'all' | 'review' | 'completed'

function formatAmount(amount: number) {
  return new Intl.NumberFormat('ru-RU').format(amount) + ' ₽'
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Неизвестная ошибка сервера'
}

function App() {
  const [claims, setClaims] = useState<Claim[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<(typeof categories)[number]>('Все категории')
  const [status, setStatus] = useState<ClaimStatus | 'all'>('all')
  const [activeView, setActiveView] = useState<View>('overview')
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [actionsOpen, setActionsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  async function reload() {
    setIsLoading(true)
    try {
      const [items, alerts] = await Promise.all([claimsApi.list(), claimsApi.notifications()])
      setClaims(items)
      setNotifications(alerts)
      setSelectedId((selected) => items.some((item) => item.id === selected) ? selected : items[0]?.id ?? null)
      setError('')
    } catch (cause) {
      setError(`Не удалось загрузить данные: ${errorMessage(cause)}`)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void reload() }, [])

  const filteredClaims = useMemo(() => claims.filter((claim) => {
    const normalizedQuery = query.trim().toLowerCase()
    const matchesQuery = !normalizedQuery || [claim.number, claim.title, claim.customer].some((field) => field.toLowerCase().includes(normalizedQuery))
    const matchesCategory = category === 'Все категории' || claim.category === category
    const matchesStatus = status === 'all' || claim.status === status
    const matchesView = activeView === 'overview' || activeView === 'all' || (activeView === 'review' && claim.status === 'review') || (activeView === 'completed' && (claim.status === 'approved' || claim.status === 'rejected'))
    return matchesQuery && matchesCategory && matchesStatus && matchesView
  }), [claims, query, category, status, activeView])

  function selectView(view: View) {
    setActiveView(view)
    setStatus('all')
    setSidebarOpen(false)
  }

  function resetFilters() {
    setQuery('')
    setCategory('Все категории')
    setStatus('all')
    setActiveView('all')
  }

  const selectedClaim = claims.find((claim) => claim.id === selectedId) ?? null
  const openCount = claims.filter((claim) => claim.status === 'new' || claim.status === 'review').length
  const reviewCount = claims.filter((claim) => claim.status === 'review').length
  const approvedAmount = claims.filter((claim) => claim.status === 'approved').reduce((sum, claim) => sum + claim.amount, 0)
  const unreadCount = notifications.filter((item) => !item.read).length

  async function createClaim(input: CreateClaimInput) {
    setIsSaving(true)
    try {
      const claim = await claimsApi.create(input)
      setClaims((current) => [claim, ...current])
      setSelectedId(claim.id)
      setIsCreateOpen(false)
      setNotice('Обращение создано')
      void reloadNotifications()
    } catch (cause) {
      setError(`Не удалось создать обращение: ${errorMessage(cause)}`)
    } finally {
      setIsSaving(false)
    }
  }

  async function updateClaim(input: CreateClaimInput) {
    if (!selectedClaim) return
    setIsSaving(true)
    try {
      const updated = await claimsApi.update(selectedClaim.id, input)
      setClaims((current) => current.map((claim) => claim.id === updated.id ? updated : claim))
      setIsEditOpen(false)
      setNotice('Карточка обращения обновлена')
    } catch (cause) {
      setError(`Не удалось сохранить карточку: ${errorMessage(cause)}`)
    } finally {
      setIsSaving(false)
    }
  }

  async function reloadNotifications() {
    try { setNotifications(await claimsApi.notifications()) } catch (cause) { setError(`Не удалось загрузить уведомления: ${errorMessage(cause)}`) }
  }

  async function changeStatus(nextStatus: ClaimStatus) {
    if (!selectedClaim || selectedClaim.status === nextStatus) return
    try {
      const updated = await claimsApi.updateStatus(selectedClaim.id, nextStatus)
      setClaims((current) => current.map((claim) => claim.id === updated.id ? updated : claim))
      setNotice('Статус обращения изменён')
      void reloadNotifications()
    } catch (cause) {
      setError(`Не удалось изменить статус: ${errorMessage(cause)}`)
    }
  }

  async function assignClaim(assignedTo: string) {
    if (!selectedClaim) return
    try {
      const updated = await claimsApi.assign(selectedClaim.id, assignedTo)
      setClaims((current) => current.map((claim) => claim.id === updated.id ? updated : claim))
      setNotice('Ответственный обновлён')
    } catch (cause) {
      setError(`Не удалось назначить ответственного: ${errorMessage(cause)}`)
    }
  }

  async function deleteClaim() {
    if (!selectedClaim || !window.confirm(`Удалить обращение ${selectedClaim.number}? Это действие нельзя отменить.`)) return
    try {
      await claimsApi.remove(selectedClaim.id)
      setClaims((current) => current.filter((claim) => claim.id !== selectedClaim.id))
      setSelectedId(null)
      setActionsOpen(false)
      setNotice('Обращение удалено')
    } catch (cause) {
      setError(`Не удалось удалить обращение: ${errorMessage(cause)}`)
    }
  }

  async function markRead(item: NotificationItem) {
    if (item.read) return
    try {
      const updated = await claimsApi.markNotificationRead(item.id)
      setNotifications((current) => current.map((notification) => notification.id === updated.id ? updated : notification))
    } catch (cause) {
      setError(`Не удалось отметить уведомление: ${errorMessage(cause)}`)
    }
  }

  async function markAllRead() {
    try {
      await claimsApi.markAllNotificationsRead()
      setNotifications((current) => current.map((item) => ({ ...item, read: true })))
    } catch (cause) {
      setError(`Не удалось отметить уведомления: ${errorMessage(cause)}`)
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand"><div className="brand-mark"><ShieldCheck size={20} /></div><div><strong>СБЕР</strong><span>СТРАХОВАНИЕ</span></div></div>
        <div className="workspace-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="nav-list">
          <button className={`nav-item ${activeView === 'overview' ? 'active' : ''}`} onClick={() => selectView('overview')}><LayoutDashboard size={18} />Обзор<span className="nav-pill">{openCount}</span></button>
          <button className={`nav-item ${activeView === 'all' ? 'active' : ''}`} onClick={() => selectView('all')}><FileText size={18} />Все обращения</button>
          <button className={`nav-item ${activeView === 'review' ? 'active' : ''}`} onClick={() => selectView('review')}><Clock3 size={18} />На проверке<span className="nav-pill muted">{reviewCount}</span></button>
          <button className={`nav-item ${activeView === 'completed' ? 'active' : ''}`} onClick={() => selectView('completed')}><Check size={18} />Завершённые</button>
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setSettingsOpen(true)}><Settings2 size={18} />Настройки</button>
          <button className="nav-item" onClick={() => setHelpOpen(true)}><CircleHelp size={18} />Помощь</button>
          <button className="user-card user-button" onClick={() => setProfileOpen(true)}><div className="avatar">АК</div><div><strong>Алексей К.</strong><span>Оператор</span></div><ChevronDown size={16} /></button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Открыть меню" onClick={() => setSidebarOpen((open) => !open)}><Menu size={22} /></button>
          <div className="breadcrumbs"><span>Рабочее пространство</span><b>/</b><strong>{activeView === 'overview' ? 'Обзор' : activeView === 'all' ? 'Все обращения' : activeView === 'review' ? 'На проверке' : 'Завершённые'}</strong></div>
          <div className="topbar-actions"><button className="icon-button notification-trigger" aria-label="Уведомления" onClick={() => { setNotificationsOpen((open) => !open); if (!notificationsOpen) void reloadNotifications() }}><Bell size={19} />{unreadCount > 0 && <i />}</button><button className="topbar-avatar profile-trigger" onClick={() => setProfileOpen(true)}>АК</button></div>
        </header>
        <div className="page-content">
          <div className="page-heading"><div><div className="eyebrow">{new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).toLocaleUpperCase('ru-RU')}</div><h1>Добрый день, Алексей</h1><p>Здесь собраны все текущие обращения и задачи команды.</p></div><button className="primary-button" onClick={() => setIsCreateOpen(true)}><Plus size={18} />Новое обращение</button></div>
          {error && <div className="alert"><span>{error}</span><button aria-label="Закрыть ошибку" onClick={() => setError('')}><X size={16} /></button></div>}
          {notice && <div className="notice"><span>{notice}</span><button aria-label="Закрыть уведомление" onClick={() => setNotice('')}><X size={16} /></button></div>}
          <section className="metrics-grid"><Metric label="Открытые обращения" value={String(openCount)} detail="требуют внимания" icon={<FileText size={19} />} tone="blue" /><Metric label="На проверке" value={String(reviewCount)} detail="текущая очередь" icon={<Clock3 size={19} />} tone="orange" /><Metric label="Одобрено" value={formatAmount(approvedAmount)} detail="сумма одобренных обращений" icon={<Check size={19} />} tone="green" /><Metric label="Всего обращений" value={String(claims.length)} detail="в базе данных" icon={<CalendarDays size={19} />} tone="purple" /></section>
          <section className="content-grid">
            <div className="claims-panel panel">
              <div className="panel-heading"><div><h2>Обращения</h2><span>{filteredClaims.length} из {claims.length} обращений</span></div><button className="filter-button" onClick={() => setFiltersOpen((open) => !open)}><SlidersHorizontal size={16} />Фильтры</button></div>
              {filtersOpen && <div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по номеру, клиенту или теме" /></div><select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>{categories.map((item) => <option key={item}>{item}</option>)}</select><select value={status} onChange={(event) => setStatus(event.target.value as ClaimStatus | 'all')}><option value="all">Все статусы</option>{Object.entries(statusLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><button className="text-button" onClick={resetFilters}>Сбросить</button></div>}
              <div className="claims-list">{isLoading ? <div className="empty-state">Загрузка обращений…</div> : error && claims.length === 0 ? <div className="empty-state"><span>Сервис недоступен</span><button className="secondary-button retry-button" onClick={() => void reload()}>Повторить</button></div> : filteredClaims.length === 0 ? <div className="empty-state">Ничего не найдено. Измените фильтры или создайте обращение.</div> : filteredClaims.map((claim) => <ClaimRow claim={claim} selected={claim.id === selectedId} onClick={() => setSelectedId(claim.id)} key={claim.id} />)}</div>
            </div>
            <ClaimDetails claim={selectedClaim} actionsOpen={actionsOpen} onActionsToggle={() => setActionsOpen((open) => !open)} onEdit={() => setIsEditOpen(true)} onDelete={() => void deleteClaim()} onStatusChange={changeStatus} onAssign={assignClaim} />
          </section>
        </div>
      </main>

      {notificationsOpen && <div className="popover-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setNotificationsOpen(false)}><section className="notifications-popover"><div className="popover-heading"><h2>Уведомления</h2><div><button className="text-button" onClick={() => void markAllRead()}>Прочитать все</button><button className="close-button" aria-label="Закрыть уведомления" onClick={() => setNotificationsOpen(false)}><X size={18} /></button></div></div>{notifications.length === 0 ? <div className="empty-state">Уведомлений пока нет</div> : <ul>{notifications.map((item) => <li key={item.id} className={item.read ? '' : 'unread'}><button className="notification-item" onClick={() => { void markRead(item); const claim = claims.find((entry) => entry.id === item.claimId); if (claim) setSelectedId(claim.id); setNotificationsOpen(false) }}><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString('ru-RU')}</small></button></li>)}</ul>}</section></div>}
      {isCreateOpen && <ClaimFormModal title="Создать обращение" onClose={() => setIsCreateOpen(false)} onSubmit={createClaim} isSaving={isSaving} />}
      {isEditOpen && selectedClaim && <ClaimFormModal title="Редактировать обращение" claim={selectedClaim} onClose={() => setIsEditOpen(false)} onSubmit={updateClaim} isSaving={isSaving} />}
      {settingsOpen && <InfoModal title="Настройки рабочего пространства" onClose={() => setSettingsOpen(false)}><label className="setting-toggle"><input type="checkbox" defaultChecked /> Показывать уведомления об изменениях</label><label className="setting-toggle"><input type="checkbox" defaultChecked /> Открывать карточку после создания</label><p>Настройки хранятся для текущего сеанса рабочего пространства.</p></InfoModal>}
      {helpOpen && <InfoModal title="Помощь" onClose={() => setHelpOpen(false)}><p>Создавайте обращения, выбирайте запись для просмотра, меняйте статус и назначайте ответственного в карточке справа.</p><p>Для удаления используйте меню действий в карточке. Удаление требует подтверждения.</p></InfoModal>}
      {profileOpen && <InfoModal title="Профиль оператора" onClose={() => setProfileOpen(false)}><p><strong>Алексей К.</strong></p><p>Роль: оператор по работе с обращениями</p><button className="secondary-button" onClick={() => { setProfileOpen(false); setNotice('Вы работаете в локальном демонстрационном профиле') }}>Показать статус профиля</button></InfoModal>}
    </div>
  )
}

function Metric({ label, value, detail, icon, tone }: { label: string; value: string; detail: string; icon: ReactNode; tone: string }) { return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></div> }
function ClaimRow({ claim, selected, onClick }: { claim: Claim; selected: boolean; onClick: () => void }) { return <button className={`claim-row ${selected ? 'selected' : ''}`} onClick={onClick}><div className="claim-row-main"><div className="claim-icon">{claim.category === 'Авто' ? 'АВ' : claim.category === 'Имущество' ? 'ИМ' : 'ЗД'}</div><div><strong>{claim.title}</strong><span>{claim.number} · {claim.customer}</span></div></div><div className="claim-row-side"><span className={`status ${statusTone[claim.status]}`}>{statusLabels[claim.status]}</span><strong>{formatAmount(claim.amount)}</strong><small>{formatDate(claim.createdAt)}</small></div></button> }

function ClaimDetails({ claim, actionsOpen, onActionsToggle, onEdit, onDelete, onStatusChange, onAssign }: { claim: Claim | null; actionsOpen: boolean; onActionsToggle: () => void; onEdit: () => void; onDelete: () => void; onStatusChange: (status: ClaimStatus) => void; onAssign: (assignedTo: string) => void }) {
  const [assignedTo, setAssignedTo] = useState(claim?.assignedTo ?? '')
  useEffect(() => { setAssignedTo(claim?.assignedTo ?? '') }, [claim?.id, claim?.assignedTo])
  if (!claim) return <div className="details-panel panel empty-details"><FilePlus2 size={30} /><h3>Выберите обращение</h3><p>Подробности обращения появятся здесь.</p></div>
  const saveAssignment = () => { if (assignedTo.trim() !== claim.assignedTo) onAssign(assignedTo.trim() || 'Не назначен') }
  return <div className="details-panel panel"><div className="details-top"><div><span className={`status ${statusTone[claim.status]}`}>{statusLabels[claim.status]}</span><h2>{claim.title}</h2><span className="muted-text">{claim.number}</span></div><div className="actions-anchor"><button className="more-button" aria-label="Действия с обращением" onClick={onActionsToggle}><MoreHorizontal size={19} /></button>{actionsOpen && <div className="actions-menu"><button onClick={onEdit}>Редактировать</button><button className="danger-action" onClick={onDelete}>Удалить</button></div>}</div></div><div className="detail-amount"><span>Сумма обращения</span><strong>{formatAmount(claim.amount)}</strong></div><div className="detail-section"><span className="section-label">КЛИЕНТ</span><div className="person-line"><div className="person-avatar">{claim.customer.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div><strong>{claim.customer}</strong><span>Частное лицо</span></div></div></div><div className="detail-section"><span className="section-label">ОПИСАНИЕ</span><p className="description">{claim.description}</p></div><div className="detail-meta"><div><span>Создано</span><strong>{formatDate(claim.createdAt)}</strong></div><label><span>Ответственный</span><input value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} onBlur={saveAssignment} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveAssignment(); event.currentTarget.blur() } }} aria-label="Ответственный" /></label><div><span>Приоритет</span><strong className={claim.priority === 'Высокий' ? 'priority-high' : ''}>{claim.priority}</strong></div></div><div className="details-actions"><span>Статус</span><select value={claim.status} onChange={(event) => onStatusChange(event.target.value as ClaimStatus)}>{Object.entries(statusLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></div></div>
}

function ClaimFormModal({ title, claim, onClose, onSubmit, isSaving }: { title: string; claim?: Claim; onClose: () => void; onSubmit: (input: CreateClaimInput) => void; isSaving: boolean }) {
  const [form, setForm] = useState<CreateClaimInput>({ title: claim?.title ?? '', category: claim?.category ?? 'Авто', amount: claim?.amount ?? 0, customer: claim?.customer ?? '', description: claim?.description ?? '' })
  const update = <K extends keyof CreateClaimInput>(key: K, value: CreateClaimInput[K]) => setForm((current) => ({ ...current, [key]: value }))
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onSubmit(form) }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !isSaving && onClose()}><form className="modal" onSubmit={submit}><div className="modal-heading"><div><span className="eyebrow">ОБРАЩЕНИЕ</span><h2>{title}</h2></div><button type="button" className="close-button" aria-label="Закрыть" onClick={onClose}><X size={20} /></button></div><label>Тема обращения<input required maxLength={160} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Например, повреждение автомобиля" /></label><div className="form-row"><label>Категория<select value={form.category} onChange={(event) => update('category', event.target.value as ClaimCategory)}><option>Авто</option><option>Имущество</option><option>Здоровье</option></select></label><label>Сумма, ₽<input required type="number" min="1" value={form.amount || ''} onChange={(event) => update('amount', Number(event.target.value))} placeholder="0" /></label></div><label>Клиент<input required maxLength={120} value={form.customer} onChange={(event) => update('customer', event.target.value)} placeholder="Имя и фамилия" /></label><label>Описание<textarea required maxLength={3000} rows={4} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Опишите обстоятельства обращения" /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Отмена</button><button type="submit" className="primary-button" disabled={isSaving}>{isSaving ? 'Сохраняем…' : claim ? 'Сохранить изменения' : 'Создать обращение'}</button></div></form></div>
}

function InfoModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) { return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal info-modal"><div className="modal-heading"><h2>{title}</h2><button type="button" className="close-button" aria-label="Закрыть" onClick={onClose}><X size={20} /></button></div><div className="info-content">{children}</div><div className="modal-actions"><button className="primary-button" onClick={onClose}>Готово</button></div></section></div>}

export default App

import React, { useCallback, useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import '@fontsource/lemonada/700.css'
import '@fontsource/cairo/900.css'
import './styles.css'
import menuData from './data/menu.json'
import { CartProvider, useCart, type CartLine, type CartOption } from './cartContext'
import { BRANCH_ADDRESS, DELIVERY_FEE, HOURS, HOTLINE, SOCIAL } from './data/site'

type Size = { code: string; labelAr: string; price: number }
type MenuOption = { id: string; labelAr: string; delta: number }
type OptionGroup = { id: string; labelAr: string; multi: boolean; options: MenuOption[] }
type MenuItem = { id: string; nameAr: string; nameEn: string; price?: number; sizes?: Size[]; spiceOption?: boolean; extraGroups?: string[] }
type Category = { id: string; nameAr: string; nameEn: string; items: MenuItem[] }
type MenuFile = { categories: Category[]; featured: string[]; optionGroups: Record<string, OptionGroup> }
const menu = menuData as MenuFile

function CartIcon() {
  const { count } = useCart()
  return <Link className="cart-link" to="/cart" aria-label="السلة"><div className="cart-wrap"><svg className="cart-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L20.5 8H6" /><circle cx="9" cy="19" r="1.2" /><circle cx="17" cy="19" r="1.2" /></svg><span className="badge">{count}</span></div></Link>
}
function UserIcon() { return <Link className="user-link" to="/profile" aria-label="حسابي"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20c.8-3.3 3.2-5 7.5-5s6.7 1.7 7.5 5" /></svg></Link> }

function allItems() { return menu.categories.flatMap(category => category.items) }
function defaultPrice(item: MenuItem) { return item.sizes ? item.sizes[Math.floor(item.sizes.length / 2)].price : item.price || 0 }
function priceLabel(item: MenuItem) { return item.sizes ? `من ${item.sizes[0].price} ج.م` : `${item.price} ج.م` }

function FeaturedCard({ item, onOpen }: { item: MenuItem; onOpen: (item: MenuItem, card: HTMLDivElement) => void }) {
  const { addItem } = useCart()
  const cardRef = useRef<HTMLDivElement>(null)
  const addPlain = (event: React.MouseEvent) => { event.stopPropagation(); addItem({ id: `${item.id}-${Date.now()}`, name: item.nameAr, unitPrice: defaultPrice(item), options: [], quantity: 1 }) }
  return <div className="product-card-holder"><div ref={cardRef} className="product-card" role="button" tabIndex={0} onClick={() => cardRef.current && onOpen(item, cardRef.current)} onKeyDown={event => { if ((event.key === 'Enter' || event.key === ' ') && cardRef.current) { event.preventDefault(); onOpen(item, cardRef.current) } }}>
    <div className="product-image-slot"><img src="/bucket.png" alt="" /></div><strong className="product-name">{item.nameAr}</strong><span className="product-detail">{item.sizes ? item.sizes.map(size => size.labelAr).join(' / ') : item.nameEn}</span><div className="product-bottom"><span className="product-price">{priceLabel(item)}</span><button className="add-button" type="button" aria-label="أضف للسلة" onClick={addPlain}>+</button></div>
  </div></div>
}

function FeaturedSection({ onOpen }: { onOpen: (item: MenuItem, card: HTMLDivElement) => void }) {
  const featured = menu.featured.map(id => allItems().find(item => item.id === id)).filter((item): item is MenuItem => Boolean(item))
  return <section className="featured-section" aria-labelledby="featured-title"><div className="featured-inner"><div className="featured-heading"><h2 id="featured-title">الأكثر <em>طلباً</em></h2></div><div className="product-row">{featured.map(item => <FeaturedCard key={item.id} item={item} onOpen={onOpen} />)}</div></div></section>
}

function ProductModal({ item, returnFocus, onClose }: { item: MenuItem; returnFocus: HTMLDivElement | null; onClose: () => void }) {
  const { addItem } = useCart()
  const [size, setSize] = useState(item.sizes?.[Math.floor((item.sizes.length || 1) / 2)]?.code || '')
  const [spice, setSpice] = useState('regular')
  const [chosen, setChosen] = useState<Record<string, string[]>>({})
  const [quantity, setQuantity] = useState(1)
  const closeRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const sizePrice = item.sizes?.find(option => option.code === size)?.price ?? item.price ?? 0
  const spiceOption = item.spiceOption ? menu.optionGroups.spice.options.find(option => option.id === spice) : undefined
  const selectedOptions: CartOption[] = [ ...(spiceOption ? [{ name: spiceOption.labelAr, price: spiceOption.delta }] : []), ...(item.sizes ? [{ name: item.sizes.find(option => option.code === size)?.labelAr || '', price: 0 }] : []), ...Object.entries(chosen).flatMap(([groupId, ids]) => ids.map(id => { const option = menu.optionGroups[groupId].options.find(value => value.id === id); return option ? { name: option.labelAr, price: option.delta } : null }).filter((option): option is CartOption => Boolean(option))) ]
  const unitPrice = sizePrice + selectedOptions.reduce((sum, option) => sum + option.price, 0)
  const total = unitPrice * quantity
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'; closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); if (event.key === 'Tab' && sheetRef.current) { const nodes = sheetRef.current.querySelectorAll<HTMLElement>('button, input'); const first = nodes[0], last = nodes[nodes.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() } } }
    document.addEventListener('keydown', onKeyDown); return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKeyDown); returnFocus?.focus() }
  }, [onClose, returnFocus])
  const toggleOption = (group: OptionGroup, option: MenuOption) => setChosen(current => ({ ...current, [group.id]: group.multi ? (current[group.id] || []).includes(option.id) ? (current[group.id] || []).filter(id => id !== option.id) : [...(current[group.id] || []), option.id] : [option.id] }))
  const addConfigured = () => { addItem({ id: `${item.id}-${Date.now()}`, name: item.nameAr, unitPrice, options: selectedOptions, quantity }); onClose() }
  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><div ref={sheetRef} className="product-modal" role="dialog" aria-modal="true" aria-labelledby="modal-product-name"><span className="grab-handle" aria-hidden="true" /><button ref={closeRef} className="modal-close" type="button" aria-label="إغلاق" onClick={onClose}>×</button><div className="modal-content"><div className="modal-image"><img src="/bucket.png" alt="" /></div><h2 id="modal-product-name">{item.nameAr}</h2><strong className="modal-price">{unitPrice} ج.م</strong>
    {item.sizes && <fieldset><legend>الحجم</legend><div className="choice-row">{item.sizes.map(option => <button key={option.code} type="button" className={size === option.code ? 'choice active' : 'choice'} onClick={() => setSize(option.code)}>{option.labelAr} {option.price} ج.م</button>)}</div></fieldset>}
    {item.spiceOption && <fieldset><legend>السبايس</legend><div className="choice-row">{menu.optionGroups.spice.options.map(option => <button key={option.id} type="button" className={spice === option.id ? 'choice active' : 'choice'} onClick={() => setSpice(option.id)}>{option.labelAr}{option.delta ? ` +${option.delta} ج.م` : ''}</button>)}</div></fieldset>}
    {item.extraGroups?.map(groupId => { const group = menu.optionGroups[groupId]; if (!group) return null; return <fieldset key={group.id}><legend>{group.labelAr}</legend><div className="extra-list">{group.options.map(option => <label className="extra-chip" key={option.id}><input type={group.multi ? 'checkbox' : 'radio'} name={group.id} checked={(chosen[group.id] || []).includes(option.id)} onChange={() => toggleOption(group, option)} />{option.labelAr} +{option.delta}</label>)}</div></fieldset> })}
    <fieldset><legend>الكمية</legend><div className="stepper"><button type="button" aria-label="نقص الكمية" onClick={() => setQuantity(value => Math.max(1, value - 1))}>−</button><strong>{quantity}</strong><button type="button" aria-label="زد الكمية" onClick={() => setQuantity(value => Math.min(20, value + 1))}>+</button></div></fieldset><div className="modal-total"><span>الإجمالي</span><strong>{total} ج.م</strong></div></div><div className="modal-footer"><button className="modal-add" type="button" onClick={addConfigured}>أضف للسلة — {total} ج.م</button></div></div></div>
}

function MenuSection({ onOpen }: { onOpen: (item: MenuItem, card: HTMLDivElement) => void }) {
  const [category, setCategory] = useState(() => new URLSearchParams(window.location.search).get('cat') || 'all')
  const sectionRef = useRef<HTMLElement>(null)
  const categories = [{ id: 'all', nameAr: 'الكل' }, ...menu.categories.map(item => ({ id: item.id, nameAr: item.nameAr }))]
  const visible = category === 'all' ? allItems() : menu.categories.find(item => item.id === category)?.items || []
  const selectCategory = (id: string) => { setCategory(id); const url = new URL(window.location.href); id === 'all' ? url.searchParams.delete('cat') : url.searchParams.set('cat', id); window.history.replaceState({}, '', url); requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }
  return <section ref={sectionRef} className="menu-section" aria-labelledby="menu-title"><div className="menu-heading"><h2 id="menu-title"><em>المنيو</em></h2><p>كل الأسعار شاملة الضريبة</p></div><div className="category-chips" aria-label="تصنيفات المنيو">{categories.map(item => <button key={item.id} type="button" className={category === item.id ? 'category-chip active' : 'category-chip'} onClick={() => selectCategory(item.id)}>{item.nameAr}</button>)}</div><div className="menu-grid">{visible.map(item => <FeaturedCard key={item.id} item={item} onOpen={onOpen} />)}</div></section>
}

function InfoIcon({ type }: { type: 'pin' | 'clock' | 'truck' }) {
  const paths = type === 'pin' ? <><path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" /><circle cx="12" cy="10" r="2" /></> : type === 'clock' ? <><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></> : <><path d="M3 6h10v9H3zM13 10h4l3 3v2h-7z" /><circle cx="7" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></>
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
}

function SocialIcon({ type }: { type: 'facebook' | 'instagram' | 'tiktok' }) {
  if (type === 'facebook') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.4 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V4a20 20 0 0 0-2.4-.1c-2.4 0-4 1.5-4 4.1V10H8v3h2.3v8h3.1Z" /></svg>
  if (type === 'instagram') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg>
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.4 4c.3 1.7 1.3 2.8 3 3v3a7 7 0 0 1-3-.8v6.2a5.6 5.6 0 1 1-4.8-5.5v3.1a2.5 2.5 0 1 0 1.7 2.4V4h3.1Z" /></svg>
}

function Footer() {
  return <footer className="site-footer"><div className="footer-inner"><div className="footer-brand"><div className="footer-logo-plate"><img src="/logo.png" alt="Chicken Kickers" /></div><strong>CHICKEN KICKERS</strong></div><div className="footer-hotline"><a className="footer-number" dir="ltr" href={`tel:${HOTLINE}`}>{HOTLINE}</a><span>خط ساخن على طول</span></div><div className="footer-info">{BRANCH_ADDRESS.split('\n').map(address => <p key={address}><InfoIcon type="pin" /><span>{address}</span></p>)}<p><InfoIcon type="clock" /><span>{HOURS}</span></p></div><div className="footer-social"><h2>تواصل معانا</h2><div className="social-links"><a href={SOCIAL.facebook} target="_blank" rel="noopener" aria-label="Facebook"><SocialIcon type="facebook" /></a><a href={SOCIAL.instagram} target="_blank" rel="noopener" aria-label="Instagram"><SocialIcon type="instagram" /></a><a href={SOCIAL.tiktok} target="_blank" rel="noopener" aria-label="TikTok"><SocialIcon type="tiktok" /></a></div></div><div className="footer-bottom"><p>© 2026 تشيكن كيكرز — كل الحقوق محفوظة</p><strong>متقاومش القرمشة وخلاص</strong></div></div></footer>
}

function EmptyCartIcon() { return <svg className="empty-cart-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L20.5 8H6" /><circle cx="9" cy="19" r="1.2" /><circle cx="17" cy="19" r="1.2" /></svg> }

function CartItemRow({ line }: { line: CartLine }) {
  const { updateQuantity, removeLine } = useCart()
  const options = line.options.map(option => option.name).filter(Boolean).join(' • ')
  return <div className="receipt-item-row"><div className="receipt-item-name"><strong>{line.name}</strong>{options && <span>{options}</span>}</div><div className="receipt-quantity-stepper"><button type="button" aria-label="نقص الكمية" onClick={() => updateQuantity(line.id, line.quantity - 1)}>−</button><b>{line.quantity}</b><button type="button" aria-label="زد الكمية" onClick={() => updateQuantity(line.id, Math.min(20, line.quantity + 1))}>+</button></div><span className="receipt-unit-price">{line.unitPrice} ج.م</span><strong className="receipt-line-total">{line.lineTotal} ج.م</strong><button className="receipt-remove" type="button" aria-label="احذف" onClick={() => removeLine(line.id)}>×</button></div>
}

function CartActionBar({ total }: { total: number }) { return <div className="cart-action-bar"><div><small>الإجمالي</small><strong>{total} ج.م</strong></div><Link to="/checkout">كمّل الطلب</Link></div> }

function EmptyReceipt() {
  const goMenu = () => setTimeout(() => document.querySelector('.menu-section')?.scrollIntoView({ behavior: 'smooth' }), 100)
  return <main className="cart-page receipt-page"><div className="receipt-wrapper"><div className="receipt-card"><div className="receipt-head"><img src="/logo.png" alt="Chicken Kickers" /><b>CHICKEN KICKERS</b></div><div className="receipt-band">سلة الطلب <em>0</em></div><div className="empty-cart-state receipt-empty-state"><EmptyCartIcon /><h2>السلة فاضية</h2><p>لسه مضفتش حاجة، المنيو مستنيك</p><Link className="empty-menu-button" to="/" onClick={goMenu}>روح للمنيو</Link></div></div></div></main>
}

type Profile = { name: string; phone: string; email: string; address: string; customerNumber?: string; joinedAt?: string }

function CartPage() {
  const { lines, clear } = useCart()
  const [confirmClear, setConfirmClear] = useState(false)
  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  if (!lines.length) return <EmptyReceipt />
  return <><main className="cart-page receipt-page"><div className="receipt-wrapper"><div className="receipt-card"><div className="receipt-head"><img src="/logo.png" alt="Chicken Kickers" /><b>CHICKEN KICKERS</b></div><div className="receipt-band">سلة الطلب <em>{lines.length}</em></div><div className="receipt-table-head"><span>الصنف</span><span>الكمية</span><span>السعر</span><span>الإجمالي</span><i /></div><div className="receipt-items">{lines.map(line => <CartItemRow key={line.id} line={line} />)}</div><div className="receipt-totals"><div><span>المجموع</span><b>{total} ج.م</b></div><div><span>خدمة التوصيل</span><b>{DELIVERY_FEE === 0 ? 'مجاني' : `${DELIVERY_FEE} ج.م`}</b></div><div className="receipt-final"><strong>الإجمالي النهائي</strong><strong>{total + DELIVERY_FEE} ج.م</strong></div><div className="receipt-cheeky">لو القرمشة عجبتك قول لحد</div><Link className="desktop-checkout-button" to="/checkout">كمّل الطلب</Link></div></div><div className="clear-cart-wrap">{confirmClear ? <span>متأكد؟ <button type="button" onClick={() => { clear(); setConfirmClear(false) }}>آه</button> / <button type="button" onClick={() => setConfirmClear(false)}>لأ</button></span> : <button type="button" onClick={() => setConfirmClear(true)}>امسح السلة</button>}</div></div></main><CartActionBar total={total + DELIVERY_FEE} /></>
}

function Home() {
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null)
  const [returnFocus, setReturnFocus] = useState<HTMLDivElement | null>(null)
  const openProduct = (item: MenuItem, card: HTMLDivElement) => { setReturnFocus(card); setSelectedItem(item) }
  const closeProduct = useCallback(() => setSelectedItem(null), [])
  return <><main className="hero"><div className="headline-block"><span className="chip">فراخ طازة • قرمشة كل يوم</span><h1><span>متقاومش</span><span className="red">القرمشة</span><span className="final-line"><mark>وخلاص</mark><span className="bucket-wrap"><img src="/bucket.png" alt="دلو دجاج مقرمش" /><i /></span></span></h1></div><div className="actions"><a className="button primary" href={`tel:${HOTLINE}`}>اتصل بينا</a><button className="button secondary" type="button">المنيو</button></div></main><FeaturedSection onOpen={openProduct} /><MenuSection onOpen={openProduct} /><Footer />{selectedItem && <ProductModal item={selectedItem} returnFocus={returnFocus} onClose={closeProduct} />}</>
}

function CheckoutPage() {
  const { lines, clear } = useCart()
  const navigate = useNavigate()
  const [form, setForm] = useState(() => { try { const profile = JSON.parse(localStorage.getItem('profile') || '{}') as Partial<Profile>; return { name: profile.name || '', phone: profile.phone || '', phone2: '', type: 'delivery', area: '', street: '', address: profile.address || '', payment: 'cash', note: '' } } catch { return { name: '', phone: '', phone2: '', type: 'delivery', area: '', street: '', address: '', payment: 'cash', note: '' } } })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const nameRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const phone2Ref = useRef<HTMLInputElement>(null)
  const areaRef = useRef<HTMLInputElement>(null)
  const streetRef = useRef<HTMLInputElement>(null)
  const addressRef = useRef<HTMLTextAreaElement>(null)
  const submittingRef = useRef(false)
  useEffect(() => { if (!lines.length && !submittingRef.current) navigate('/cart', { replace: true }) }, [lines.length, navigate])
  if (!lines.length) return null
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  const deliveryFee = form.type === 'pickup' ? 0 : DELIVERY_FEE
  const total = subtotal + deliveryFee
  const setField = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }))
  const validate = () => {
    const next: Record<string, string> = {}
    if (form.name.trim().length < 3) next.name = 'اكتب الاسم كاملًا'
    if (!/^01[0125]\d{8}$/.test(form.phone)) next.phone = 'اكتب رقم موبايل مصري صحيح'
    if (!/^01[0125]\d{8}$/.test(form.phone2)) next.phone2 = 'اكتب رقم موبايل مصري صحيح'
    if (form.type === 'delivery' && form.area.trim().length < 2) next.area = 'اكتب المنطقة'; if (form.type === 'delivery' && form.street.trim().length < 2) next.street = 'اكتب الشارع'; if (form.type === 'delivery' && form.address.trim().length < 5) next.address = 'اكتب العنوان بالتفصيل'
    setErrors(next)
    const first = next.name ? nameRef.current : next.phone ? phoneRef.current : next.phone2 ? phone2Ref.current : next.area ? areaRef.current : next.street ? streetRef.current : next.address ? addressRef.current : null
    if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); first.focus() }
    return Object.keys(next).length === 0
  }
  const submit = (event: React.FormEvent) => { event.preventDefault(); if (!validate()) return; submittingRef.current = true; const id = `CK-${10000 + Math.floor(Math.random() * 90000)}`; const order = { id, items: lines, customer: { name: form.name.trim(), phone: form.phone, phone2: form.phone2 }, type: form.type, area: form.type === 'delivery' ? form.area.trim() : '', street: form.type === 'delivery' ? form.street.trim() : '', address: form.type === 'delivery' ? form.address.trim() : '', payment: form.payment, note: form.note.trim(), subtotal, deliveryFee, total, timestamp: new Date().toISOString() }; localStorage.setItem('orders', JSON.stringify([order, ...JSON.parse(localStorage.getItem('orders') || '[]')].slice(0, 20))); localStorage.setItem('profile', JSON.stringify({ name: form.name.trim(), phone: form.phone, email: '', address: form.address.trim() })); clear(); navigate(`/order/${id}`) }
  return <><main className="cart-page receipt-page checkout-page"><div className="receipt-wrapper"><form className="receipt-card checkout-card" onSubmit={submit} noValidate><div className="receipt-head"><img src="/logo.png" alt="Chicken Kickers" /><b>CHICKEN KICKERS</b></div><div className="receipt-band">بيانات الطلب <em>الخطوة ٢ من ٢</em></div><div className="checkout-fields"><label>الاسم<input ref={nameRef} value={form.name} onChange={event => setField('name', event.target.value)} placeholder="الاسم بالكامل" aria-invalid={Boolean(errors.name)} />{errors.name && <small>{errors.name}</small>}</label><label>الهاتف<input ref={phoneRef} value={form.phone} onChange={event => setField('phone', event.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" aria-invalid={Boolean(errors.phone)} />{errors.phone && <small>{errors.phone}</small>}</label><label>رقم هاتف 2<input ref={phone2Ref} value={form.phone2} onChange={event => setField('phone2', event.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" aria-invalid={Boolean(errors.phone2)} />{errors.phone2 && <small>{errors.phone2}</small>}</label><fieldset><legend>نوع الطلب</legend><div className="checkout-pills"><button type="button" className={form.type === 'delivery' ? 'choice active' : 'choice'} onClick={() => setField('type', 'delivery')}>توصيل</button><button type="button" className={form.type === 'pickup' ? 'choice active' : 'choice'} onClick={() => setField('type', 'pickup')}>استلام من الفرع</button></div></fieldset>{form.type === 'delivery' && <><label>المنطقة<input ref={areaRef} value={form.area} onChange={event => setField('area', event.target.value)} placeholder="المنطقة" />{errors.area && <small>{errors.area}</small>}</label><label>الشارع<input ref={streetRef} value={form.street} onChange={event => setField('street', event.target.value)} placeholder="اسم الشارع" />{errors.street && <small>{errors.street}</small>}</label><label>العنوان بالتفصيل<textarea ref={addressRef} value={form.address} onChange={event => setField('address', event.target.value)} placeholder="رقم العمارة، الدور، علامة مميزة" rows={2} aria-invalid={Boolean(errors.address)} />{errors.address && <small>{errors.address}</small>}</label></>}<fieldset><legend>الدفع</legend><div className="checkout-pills"><button type="button" className={form.payment === 'cash' ? 'choice active' : 'choice'} onClick={() => setField('payment', 'cash')}>كاش عند الاستلام</button><button type="button" className={form.payment === 'card' ? 'choice active' : 'choice'} onClick={() => setField('payment', 'card')}>فيزا عند الاستلام</button></div></fieldset><label>ملاحظات<input value={form.note} onChange={event => setField('note', event.target.value)} placeholder="أي حاجة تحب تضيفها" /></label></div><div className="checkout-summary"><div><span>المجموع</span><b>{subtotal} ج.م</b></div><div><span>خدمة التوصيل</span><b>{deliveryFee === 0 ? 'مجاني' : `${deliveryFee} ج.م`}</b></div><div className="receipt-final"><strong>الإجمالي النهائي</strong><strong>{total} ج.م</strong></div></div><button className="checkout-submit" type="submit">أكد الطلب</button></form></div></main><div className="checkout-mobile-bar"><div><small>الإجمالي</small><strong>{total} ج.م</strong></div><button type="button" onClick={() => { const formElement = document.querySelector<HTMLFormElement>('.checkout-card'); formElement?.requestSubmit() }}>أكد الطلب</button></div></>
}
type SavedOrder = { id: string; items: CartLine[]; customer: { name: string; phone: string; phone2?: string }; type: string; area?: string; street?: string; address: string; payment: string; note?: string; subtotal: number; deliveryFee: number; total: number; timestamp: string }
function orderLabel(type: string) { return type === 'pickup' ? 'استلام من الفرع' : 'توصيل' }
function paymentLabel(payment: string) { return payment === 'card' ? 'فيزا عند الاستلام' : 'كاش عند الاستلام' }
function OrderItems({ items }: { items: CartLine[] }) { return <><div className="receipt-table-head confirmation-table-head"><span>الصنف</span><span>الكمية</span><span>السعر</span><span>الإجمالي</span><i /></div>{items.map(line => <div className="receipt-item-row confirmation-item-row" key={line.id}><div className="receipt-item-name"><strong>{line.name}</strong>{line.options.length > 0 && <span>{line.options.map(option => option.name).join(' • ')}</span>}</div><span className="receipt-quantity">{line.quantity}</span><span className="receipt-unit-price">{line.unitPrice} ج.م</span><strong className="receipt-line-total">{line.lineTotal} ج.م</strong></div>)}</> }
function OrderPage() {
  const { id } = useParams()
  const order = (() => { try { return (JSON.parse(localStorage.getItem('orders') || '[]') as SavedOrder[]).find(item => item.id === id) } catch { return undefined } })()
  if (!order) return <main className="order-missing"><h1>مش لاقيين الطلب ده</h1><Link to="/">رجّع للرئيسية</Link></main>
  const date = new Date(order.timestamp).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', ' -')
  const seed = [...order.id].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return <main className="order-page"><div className="order-success"><span>✓</span><strong>تم الطلب</strong><small>هنكلمك على الرقم اللي كتبته</small></div><div className="receipt-wrapper order-receipt-wrapper"><div className="receipt-card order-receipt"><div className="receipt-head"><img src="/logo.png" alt="Chicken Kickers" /><b>CHICKEN KICKERS</b></div><div className="receipt-band">طلب رقم <em dir="ltr">#{order.id}</em></div><div className="order-date" dir="ltr">{date}</div><div className="order-meta"><div><span>الاسم</span><b>{order.customer.name}</b></div><div><span>رقم هاتف 1</span><b dir="ltr">{order.customer.phone}</b></div>{order.customer.phone2 && <div><span>رقم هاتف 2</span><b dir="ltr">{order.customer.phone2}</b></div>}<div><span>نوع الطلب</span><b>{orderLabel(order.type)}</b></div>{order.type !== 'pickup' && <><div><span>المنطقة</span><b>{order.area}</b></div><div><span>الشارع</span><b>{order.street}</b></div><div><span>العنوان بالتفصيل</span><b>{order.address}</b></div></>}<div><span>الدفع</span><b>{paymentLabel(order.payment)}</b></div>{order.note && <div><span>الملاحظات</span><b>{order.note}</b></div>}</div><OrderItems items={order.items} /><div className="receipt-totals"><div><span>المجموع</span><b>{order.subtotal} ج.م</b></div><div><span>خدمة التوصيل</span><b>{order.deliveryFee === 0 ? 'مجاني' : `${order.deliveryFee} ج.م`}</b></div><div className="receipt-final"><strong>الإجمالي النهائي</strong><strong>{order.total} ج.م</strong></div><div className="receipt-cheeky">لو القرمشة عجبتك قول لحد</div><div className="order-barcode" style={{ backgroundImage: 'repeating-linear-gradient(90deg, #111 0 2px, transparent 2px 5px)', backgroundSize: `${seed % 4 + 2}px 100%` }} /><div className="order-code" dir="ltr">{order.id}</div></div></div><div className="order-actions"><div><button type="button" onClick={() => window.print()}>اطبع الفاتورة</button><Link to="/cart">اطلب تاني</Link></div><Link to="/">رجّع للرئيسية</Link></div></div></main>
}
function ProfilePage() {
  const { addItem } = useCart()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Profile>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('profile') || '{}') as Partial<Profile> & { customerNumber?: string; joinedAt?: string }
      const next = { name: '', phone: '', email: '', address: '', ...stored, customerNumber: stored.customerNumber || `CK-C-${1000 + Math.floor(Math.random() * 9000)}`, joinedAt: stored.joinedAt || new Date().toISOString() }
      localStorage.setItem('profile', JSON.stringify(next))
      return next
    } catch { return { name: '', phone: '', email: '', address: '', customerNumber: 'CK-C-1042', joinedAt: new Date().toISOString() } }
  })
  const [savedProfile, setSavedProfile] = useState(profile)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const [orders] = useState<SavedOrder[]>(() => { try { return JSON.parse(localStorage.getItem('orders') || '[]') as SavedOrder[] } catch { return [] } })
  const nameRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const changed = JSON.stringify(profile) !== JSON.stringify(savedProfile)
  const valid = profile.name.trim().length >= 3 && /^01[0125]\d{8}$/.test(profile.phone) && (!profile.email || /^\S+@\S+\.\S+$/.test(profile.email))
  const update = (key: keyof Profile, value: string) => setProfile(current => ({ ...current, [key]: value }))
  const save = () => { const next: Record<string, string> = {}; if (profile.name.trim().length < 3) next.name = 'اكتب الاسم كاملًا'; if (!/^01[0125]\d{8}$/.test(profile.phone)) next.phone = 'اكتب رقم موبايل مصري صحيح'; if (profile.email && !/^\S+@\S+\.\S+$/.test(profile.email)) next.email = 'اكتب إيميل صحيح'; setErrors(next); const first = next.name ? nameRef.current : next.phone ? phoneRef.current : null; if (first) { first.focus(); first.scrollIntoView({ behavior: 'smooth', block: 'center' }) } if (Object.keys(next).length) return; localStorage.setItem('profile', JSON.stringify(profile)); setSavedProfile(profile); setSaved(true); window.setTimeout(() => setSaved(false), 2000) }
  const repeatOrder = (order: SavedOrder) => { order.items.forEach(line => addItem({ id: line.id, name: line.name, unitPrice: line.unitPrice, options: line.options, quantity: line.quantity })); navigate('/cart') }
  const joined = new Date(profile.joinedAt || new Date().toISOString()).toLocaleDateString('en-GB')
  return <main className="profile-receipt-page"><div className="profile-receipt-wrapper"><div className="profile-receipt-card receipt-card"><div className="receipt-head"><img src="/logo.png" alt="Chicken Kickers" /><b>CHICKEN KICKERS</b></div><div className="receipt-band">كارت العميل <em dir="ltr">#{profile.customerNumber}</em></div><div className="profile-joined">عضو من {joined}</div><div className="profile-card"><label>الاسم<input ref={nameRef} value={profile.name} onChange={event => update('name', event.target.value)} placeholder="الاسم بالكامل" />{errors.name && <small>{errors.name}</small>}</label><label>الهاتف<input ref={phoneRef} value={profile.phone} onChange={event => update('phone', event.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" />{errors.phone && <small>{errors.phone}</small>}</label><label>الإيميل<input value={profile.email} onChange={event => update('email', event.target.value)} dir="ltr" placeholder="name@example.com" />{errors.email && <small>{errors.email}</small>}</label><label>العنوان<textarea value={profile.address} onChange={event => update('address', event.target.value)} rows={2} placeholder="العنوان بالتفصيل" /></label><button className="profile-save" type="button" disabled={!changed || !valid} onClick={save}>حفظ البيانات</button>{saved && <div className="profile-saved"><b>✓</b> تم الحفظ</div>}</div><div className="profile-cheeky">لو القرمشة عجبتك قول لحد</div></div></div><section className="profile-orders-receipt"><h2>طلباتي</h2>{!orders.length ? <div className="orders-empty profile-empty-ticket"><EmptyCartIcon /><strong>لسه معملتش طلب</strong><p>أول ما تطلب حاجة هتلاقيها هنا</p><b>كل معاكس؟ ابدأ بدلو</b><Link to="/">روح للمنيو</Link></div> : <div className="orders-list">{orders.map((order, index) => { const date = new Date(order.timestamp).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', ' -'); const first = order.items[0]?.name || ''; return <article className="profile-order-ticket" key={order.id} style={{ transform: `rotate(${index % 2 === 0 ? '-1' : '1'}deg)` }}><div className="profile-order-top"><div><strong dir="ltr">#{order.id}</strong><small dir="ltr">{date}</small></div><span>تم</span></div><p>{first}{order.items.length > 1 ? ` + ${order.items.length - 1} أصناف` : ''}</p><div className="profile-order-bottom"><b>{order.total} ج.م</b><button type="button" onClick={() => repeatOrder(order)}>اطلب تاني</button></div></article> })}</div>}</section><div className="profile-bottom-copy">كيكرز رغم أنفك</div></main>
}function SiteNav() { return <nav className="navbar" aria-label="التنقل الرئيسي"><Link className="brand-link" to="/"><div className="brand"><img src="/logo.png" alt="Chicken Kickers" /><span>CHICKEN KICKERS</span></div></Link><div className="nav-tools"><UserIcon /><CartIcon /></div></nav> }
function App() { return <BrowserRouter><SiteNav /><Routes><Route path="/" element={<Home />} /><Route path="/cart" element={<CartPage />} /><Route path="/checkout" element={<CheckoutPage />} /><Route path="/order/:id" element={<OrderPage />} /><Route path="/profile" element={<ProfilePage />} /></Routes></BrowserRouter> }

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><CartProvider><App /></CartProvider></React.StrictMode>)

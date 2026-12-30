import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type CartOption = { name: string; price: number }
export type CartLine = { id: string; name: string; unitPrice: number; options: CartOption[]; quantity: number; lineTotal: number }

type CartContextValue = { lines: CartLine[]; count: number; addItem: (item: Omit<CartLine, 'lineTotal'>) => void; updateQuantity: (id: string, quantity: number) => void; removeLine: (id: string) => void; clear: () => void }
const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = 'chicken-kickers-cart'

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as CartLine[] } catch { return [] }
  })
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)) }, [lines])
  const addItem = (item: Omit<CartLine, 'lineTotal'>) => setLines(current => {
    const incomingOptions = item.options.map(option => option.name).join('|')
    const existing = current.find(line => line.name === item.name && line.unitPrice === item.unitPrice && line.options.map(option => option.name).join('|') === incomingOptions)
    if (existing) return current.map(line => line.id === existing.id ? { ...line, quantity: Math.min(20, line.quantity + item.quantity), lineTotal: line.unitPrice * Math.min(20, line.quantity + item.quantity) } : line)
    return [...current, { ...item, lineTotal: item.unitPrice * item.quantity }]
  })
  const updateQuantity = (id: string, quantity: number) => setLines(current => quantity <= 0 ? current.filter(line => line.id !== id) : current.map(line => line.id === id ? { ...line, quantity, lineTotal: line.unitPrice * quantity } : line))
  const removeLine = (id: string) => setLines(current => current.filter(line => line.id !== id))
  const clear = () => setLines([])
  const value = useMemo(() => ({ lines, count: lines.reduce((sum, line) => sum + line.quantity, 0), addItem, updateQuantity, removeLine, clear }), [lines])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside CartProvider')
  return value
}

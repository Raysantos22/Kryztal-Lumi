import { Link } from 'react-router-dom'
import { useBag } from '../lib/BagContext.jsx'
import { useSeo } from '../lib/useSeo.js'
import OrderForm from '../components/OrderForm.jsx'

export default function Checkout() {
  const {items, hasProblems, setQuantity, clear} = useBag()
  useSeo({title:'Checkout',noindex:true})
  const item = items[0]
  if (hasProblems || !item || items.length !== 1) {
    return <div className="container-page py-20 text-center">
      <h1 className="font-display text-3xl">{item ? 'Review your bag' : 'Your bag is empty'}</h1>
      <Link className="btn-solid mt-6" to={item ? '/bag' : '/shop'}>{item ? 'Return to bag' : 'Shop Magic Blush'}</Link>
    </div>
  }
  return <section className="mx-auto max-w-xl px-5 py-9 sm:py-14">
    <h1 className="mb-6 font-display text-4xl text-noir">Complete your order</h1>
    <OrderForm product={item.product} qty={item.quantity} onQtyChange={q=>setQuantity(item.product_id,null,q)} onConfirmed={clear} />
    <div className="mt-5 text-center"><Link to="/bag" className="text-sm text-rose-700 underline underline-offset-4">Return to bag</Link></div>
  </section>
}

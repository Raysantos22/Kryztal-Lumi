import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import OrderOptions from './OrderOptions.jsx'
import OrderSummary, { ProductPhoto } from './OrderSummary.jsx'
import { BagLine } from './BagDrawer.jsx'
import { api } from '../lib/api/index.js'
import { useAsync } from '../lib/useAsync.js'
import { useStore } from '../lib/StoreContext.jsx'
import { formatMoney } from '../lib/format.js'
import { mobileNumber } from '../lib/pricing.js'
import { rememberOrder } from '../lib/orderMemory.js'
import { ErrorBox, Field, Spinner } from './ui.jsx'

export function PriceBlock({price, compareAt, savingsNote, className = ''}) {
  const save = compareAt ? compareAt - price : 0
  return <div className={'flex flex-wrap items-baseline gap-x-3 gap-y-2 ' + className}>
    {save > 0 && <s className="text-lg text-stone-500 decoration-2">{formatMoney(compareAt)}</s>}
    <span className="text-3xl font-semibold text-rose-700 tabular-nums">{formatMoney(price)}</span>
    {save > 0 && (
      <span className="self-center rounded-full bg-[#e4f5d6] px-3 py-1.5 text-xs font-medium text-[#2b592b]">
        Save {formatMoney(save)}{savingsNote && ` ${savingsNote}`}
      </span>
    )}
  </div>
}
export function BenefitList({items, className = ''}) {
  return <ul className={'flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem] text-noir ' + className}>
    {items.map(item=><li className="flex items-center gap-1.5" key={item}><Check size={16}/>{item}</li>)}
  </ul>
}

function Area({label, level, province, city, value, onChange, disabled, error}) {
  const available = level === 'provinces' || (province && (level !== 'communes' || city))
  const {data,loading,error:problem,reload} = useAsync(
    ()=>api.locations(level,province,city),[level,province,city],{enabled:!!available},
  )
  const id = 'of-' + level
  return <Field label={label} htmlFor={id} error={error} className="min-w-0">
    <select id={id} className="input h-12 min-w-0 text-base!" required aria-invalid={!!error}
      disabled={disabled || !available || loading || !!problem}
      value={value} onChange={e=>onChange(e.target.value)}>
      <option value="">{loading ? 'Loading…' : 'Select ' + label.toLowerCase()}</option>
      {data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    {available && (problem || (!loading && data?.length===0)) &&
      <button className="mt-1 text-sm text-rose-700 underline" type="button" onClick={reload}>Unable to load areas. Retry</button>}
  </Field>
}

export default function OrderForm({product,prices,onChoice,items,onConfirmed}) {
  const {products,settings,reload} = useStore()
  const navigate = useNavigate()
  const [f,set] = useState(import.meta.env.KL_SAMPLE ? {
    name:'Sample Customer',phone:'09000000000',address_line:'1 Sample Street',
    province_id:'00',district_id:'02',commune_id:'003',landmark:'Sample gate',
  } : {name:'',phone:'',address_line:'',province_id:'',district_id:'',commune_id:'',landmark:''})
  const [errors,setErrors] = useState({})
  const [error,setError] = useState(null)
  const [busy,setBusy] = useState(false)
  const lock = useRef(false)
  const {blush, gloss, total} = prices
  const selected = products.filter(p => prices[p.kind] > 0)
  const unavailable = selected.some(p => p.stock < prices[p.kind])
  const preview = !!settings?.preview
  const update = patch => {
    set(old=>({...old,...patch}))
    setErrors(old=>Object.fromEntries(Object.entries(old).filter(([k])=>!(k in patch))))
  }
  const field = (k,label,placeholder,props={}) => <Field htmlFor={'of-'+k} label={label} optional={k==='landmark'} error={errors[k]}>
    <input id={'of-'+k} name={k} className="input h-12 text-base!" value={f[k]} onChange={e=>update({[k]:e.target.value})}
      placeholder={placeholder} required={k!=='landmark'} aria-invalid={!!errors[k]} {...props} readOnly={import.meta.env.KL_SAMPLE} autoComplete={import.meta.env.KL_SAMPLE ? 'off' : props.autoComplete}/>
  </Field>
  const submit = async event => {
    event.preventDefault()
    if (lock.current) return
    if (error?.hint==='pending') {
      const ref=error.message?.match(/KL-[A-F0-9]{16}/)?.[0]
      navigate('/track?order=' + (ref || ''))
      return
    }
    if (unavailable) return
    setError(null)
    const e = {}
    if(f.name.trim().length < 2) e.name='Enter your full name.'
    if(!mobileNumber(f.phone)) e.phone='Enter a valid Philippine mobile number.'
    if(f.address_line.trim().length < 3) e.address_line='Enter your house number and street.'
    if(!f.province_id) e.province_id='Choose your province.'
    if(!f.district_id) e.district_id='Choose your city or municipality.'
    if(!f.commune_id) e.commune_id='Choose your barangay.'
    setErrors(e)
    if(Object.keys(e).length) {
      const form = event.currentTarget
      requestAnimationFrame(()=>form.querySelector('[aria-invalid=true]:not(:disabled)')?.focus())
      return
    }
    const website = event.currentTarget.elements.website.value
    lock.current = true
    setBusy(true)
    try {
      const order=await api.createOrder({blush,gloss,method:'cod',customer:f,website})
      rememberOrder(order.order_no,f.phone)
      onConfirmed?.()
      navigate('/order/'+order.order_no,{state:{order},replace:true})
      reload()
    } catch (err) {
      setError(err)
      if(err.hint==='out_of_stock') reload()
      lock.current=false
      setBusy(false)
    }
  }
  return <form id="order-form" className="scroll-mt-24" noValidate onSubmit={submit} aria-label={product ? 'Order ' + product.name : 'Checkout'} data-testid="order-form">
    <fieldset className="min-w-0 space-y-4" disabled={busy}>
      {items ? (
        <ul className="divide-y divide-rose-100 border-b border-rose-100">
          {items.map(item => <BagLine key={item.key} item={item} compact />)}
        </ul>
      ) : (
        <OrderOptions product={product} prices={prices} onChange={onChoice} />
      )}
      <div className="space-y-3 pt-2">
        <h3 className="font-display text-2xl text-noir">Delivery details</h3>
        {import.meta.env.KL_SAMPLE && <p className="text-sm text-rose-700">Test checkout with sample details. No payment or delivery.</p>}
        <input type="text" hidden name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"/>
        {field('name','Full name','First and last name',{autoComplete:'name',maxLength:90})}
        {field('phone','Mobile number','09XX XXX XXXX',{autoComplete:'tel',type:'tel',inputMode:'tel',maxLength:24})}
        {field('address_line','Delivery address','House number, street, village',{autoComplete:'address-line1',maxLength:200})}
        <Area level="provinces" label="Province" value={f.province_id} error={errors.province_id}
          onChange={v=>update({province_id:v,district_id:'',commune_id:''})}/>
        <div className="grid gap-3 sm:grid-cols-2">
          <Area key={'city'+f.province_id} level="districts" label="City / Municipality" province={f.province_id} value={f.district_id}
            error={errors.district_id} onChange={v=>update({district_id:v,commune_id:''})}/>
          <Area key={'barangay'+f.province_id+':'+f.district_id} level="communes" label="Barangay" province={f.province_id} city={f.district_id} value={f.commune_id}
            error={errors.commune_id} onChange={v=>update({commune_id:v})}/>
        </div>
        {field('landmark','Landmark','Nearby building or delivery instructions',{maxLength:100})}
      </div>
      <section className="space-y-3 rounded-2xl border border-rose-100 bg-white/70 p-4">
        {selected.map(p => (
          <div key={p.id} className="flex items-center gap-3">
            <ProductPhoto product={p} />
            <div className="min-w-0 flex-1 text-sm font-medium">
              {p.name}<span className="block font-normal text-muted">{p.specs[0].value} × {prices[p.kind]}</span>
            </div>
            <div className="text-right font-medium text-noir">
              {p.compare_at_price && <s className="block text-xs font-normal text-muted">{formatMoney(p.compare_at_price*prices[p.kind])}</s>}
              {formatMoney(p.price * prices[p.kind])}
            </div>
          </div>
        ))}
        <OrderSummary prices={prices} />
      </section>
      <ErrorBox error={error}/>
      <button type="submit" disabled={busy || !total || (unavailable && error?.hint!=='pending')} className="btn-solid w-full">
        {busy ? <><Spinner className="h-5 w-5 text-white"/> Confirming order…</> :
          error?.hint==='pending' ? 'Check order status' : (preview?'Place test order':'Place COD order')+' · '+formatMoney(total)}
      </button>
      <p className="text-center text-xs text-muted">{preview ? 'Use sample details only. This preview cannot send orders.' : 'Your name, mobile number and delivery details go to Kryztal Lumi through Pancake POS to process and deliver this order.'}</p>
    </fieldset>
  </form>
}

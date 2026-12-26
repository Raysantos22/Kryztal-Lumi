import { Link, useLocation, useParams } from 'react-router-dom'
import { api } from '../lib/api/index.js'
import { useAsync } from '../lib/useAsync.js'
import { useSeo } from '../lib/useSeo.js'
import { recallOrderPhone } from '../lib/orderMemory.js'
import { ErrorBox, Loading } from '../components/ui.jsx'
import { Sparkle } from '../components/icons.jsx'
import OrderDetails from '../components/OrderDetails.jsx'

export default function OrderPlaced() {
  const {orderNo} = useParams()
  const {state} = useLocation()
  const phone = recallOrderPhone(orderNo)
  const receipt = state?.order?.order_no === orderNo ? state.order : null
  const lookup = useAsync(()=>api.getOrder(orderNo,phone),[orderNo,phone],{enabled:!receipt && !!phone})
  const order = receipt || lookup.data
  useSeo({title:'Your order',noindex:true})
  if (!order && lookup.loading) return <Loading label="Loading your order…" />
  return <div className="bg-pearl pb-16">
    <div className="border-b border-rose-100 bg-blush-100">
      <div className="container-page py-10 text-center">
        <Sparkle className="mx-auto h-9 w-9 text-rose-500"/>
        <h1 className="mt-4 font-display text-4xl text-noir">{!order ? 'Find your order' : order.preview ? 'Test order complete' : 'Thank you for your order'}</h1>
        {order?.preview && <p className="mt-3 text-rose-700">Preview only. Nothing was sent to Pancake POS.</p>}
        <p className="mt-4 text-sm text-noir">Order number <Link to={'/track?order='+encodeURIComponent(orderNo)} className="font-semibold underline underline-offset-2" data-testid="placed-order-no">{orderNo}</Link></p>
      </div>
    </div>
    <div className="container-page max-w-4xl pt-8">
      <ErrorBox error={lookup.error}/>
      {order && <OrderDetails order={order}/>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/shop" className="btn-outline">Continue shopping</Link>
        <Link to="/shipping-returns" className="btn-solid">Shipping details</Link>
      </div>
    </div>
  </div>
}

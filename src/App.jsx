import { BrowserRouter, Route, Routes, Navigate, useLocation } from 'react-router-dom'
import { StoreProvider } from './lib/StoreContext.jsx'
import { BagProvider } from './lib/BagContext.jsx'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Shop from './pages/Shop.jsx'
import Product from './pages/Product.jsx'
import Bag from './pages/Bag.jsx'
import Checkout from './pages/Checkout.jsx'
import OrderPlaced from './pages/OrderPlaced.jsx'
import Track from './pages/Track.jsx'
import { About, Contact, Faq, ShippingReturns } from './pages/Info.jsx'
import NotFound from './pages/NotFound.jsx'

function LegacyProduct() {
  const {search,hash} = useLocation()
  return <Navigate replace to={{pathname:'/product/magic-blush',search,hash}} />
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <BagProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="shop" element={<Shop />} />
              <Route path="product/crystal-blush" element={<LegacyProduct />} />
              <Route path="products/kryztal-lumi-magic-blush-lip-balm" element={<LegacyProduct />} />
              <Route path="product/:slug" element={<Product />} />
              <Route path="bag" element={<Bag />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="order/:orderNo" element={<OrderPlaced />} />
              <Route path="track" element={<Track />} />
              <Route path="about" element={<About />} />
              <Route path="faq" element={<Faq />} />
              <Route path="shipping-returns" element={<ShippingReturns />} />
              <Route path="contact" element={<Contact />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BagProvider>
      </StoreProvider>
    </BrowserRouter>
  )
}

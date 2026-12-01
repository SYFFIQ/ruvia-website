// Ruvia Admin entry (admin.html, served at /admin.html). Hash routes under #/admin/...
// so the file works when opened straight from disk.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, RouterProvider, createHashRouter } from 'react-router-dom';
import '../styles/admin.scss';
import { AdminProvider } from './db';
import { NotFound, RequireAuth, RequireModule, Root } from './Layout';
import Activity from './pages/Activity';
import Categories from './pages/Categories';
import Content from './pages/Content';
import { CustomerDetail, Customers } from './pages/Customers';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Login from './pages/Login';
import LuckyDraw from './pages/LuckyDraw';
import { OrderDetail, OrderNew, Orders } from './pages/Orders';
import { ProductDetail, ProductForm, Products } from './pages/Products';
import Reports from './pages/Reports';
import Reviews from './pages/Reviews';
import Settings from './pages/Settings';
import Users from './pages/Users';
import Vouchers from './pages/Vouchers';

const router = createHashRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: <Navigate to="/admin" replace /> },
      { path: '/admin/login', element: <Login /> },
      {
        path: '/admin',
        element: <RequireAuth />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'reports', element: <RequireModule id="reports"><Reports /></RequireModule> },
          { path: 'products', element: <RequireModule id="products"><Products /></RequireModule> },
          { path: 'products/new', element: <RequireModule id="products" op="C"><ProductForm /></RequireModule> },
          { path: 'products/:id', element: <RequireModule id="products"><ProductDetail /></RequireModule> },
          { path: 'products/:id/edit', element: <RequireModule id="products" op="U"><ProductForm /></RequireModule> },
          { path: 'categories', element: <RequireModule id="categories"><Categories /></RequireModule> },
          { path: 'inventory', element: <RequireModule id="inventory"><Inventory /></RequireModule> },
          { path: 'orders', element: <RequireModule id="orders"><Orders /></RequireModule> },
          { path: 'orders/new', element: <RequireModule id="orders" op="C"><OrderNew /></RequireModule> },
          { path: 'orders/:id', element: <RequireModule id="orders"><OrderDetail /></RequireModule> },
          { path: 'customers', element: <RequireModule id="customers"><Customers /></RequireModule> },
          { path: 'customers/:id', element: <RequireModule id="customers"><CustomerDetail /></RequireModule> },
          { path: 'reviews', element: <RequireModule id="reviews"><Reviews /></RequireModule> },
          { path: 'vouchers', element: <RequireModule id="vouchers"><Vouchers /></RequireModule> },
          { path: 'lucky-draw', element: <RequireModule id="draws"><LuckyDraw /></RequireModule> },
          { path: 'content', element: <RequireModule id="content"><Content /></RequireModule> },
          { path: 'users', element: <RequireModule id="users"><Users /></RequireModule> },
          { path: 'activity', element: <RequireModule id="activity"><Activity /></RequireModule> },
          { path: 'settings', element: <RequireModule id="settings"><Settings /></RequireModule> },
          { path: '*', element: <NotFound /> },
        ],
      },
      { path: '*', element: <Navigate to="/admin" replace /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminProvider>
      <RouterProvider router={router} />
    </AdminProvider>
  </StrictMode>,
);

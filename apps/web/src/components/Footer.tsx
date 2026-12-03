import Link from 'next/link';
import Image from 'next/image';

export function Footer() {
  return (
    <footer className="mt-12 border-t border-gray-100 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <Image src="/icon-192.png" alt="Hare Krishna Group" width={36} height={36} className="h-9 w-9 rounded-lg" />
            <span className="text-lg font-bold text-primary-900">Hare Krishna Group</span>
          </div>
          <p className="mt-3 text-sm text-gray-500">
            Your trusted marketplace for poultry medicines, hen care, layer & broiler feed, vaccines and equipment.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-gray-900">Shop</h4>
          <ul className="space-y-2 text-sm text-gray-500">
            <li><Link href="/products" className="hover:text-primary-800">All Products</Link></li>
            <li><Link href="/products?sort=newest" className="hover:text-primary-800">New Arrivals</Link></li>
            <li><Link href="/products?sort=popularity" className="hover:text-primary-800">Best Sellers</Link></li>
            <li><Link href="/wishlist" className="hover:text-primary-800">Wishlist</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-gray-900">Account</h4>
          <ul className="space-y-2 text-sm text-gray-500">
            <li><Link href="/profile" className="hover:text-primary-800">My Profile</Link></li>
            <li><Link href="/orders" className="hover:text-primary-800">My Orders</Link></li>
            <li><Link href="/login" className="hover:text-primary-800">Login</Link></li>
            <li><Link href="/register" className="hover:text-primary-800">Register</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-gray-900">Support</h4>
          <ul className="space-y-2 text-sm text-gray-500">
            <li>Prescription-only products require verification.</li>
            <li>Email: support@hkgmarketplace.in</li>
            <li>Phone: 1800-123-4567</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-100 py-4 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Hare Krishna Group Poultry & Hen Care Marketplace. All rights reserved.
      </div>
    </footer>
  );
}
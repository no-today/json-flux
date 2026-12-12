import type { TransformStep } from '../types/pipeline';

export const DEMO_SOURCE_DATA = [
  {
    id: 'usr_101',
    tier: 'Enterprise',
    profile: {
      name: 'Alice Chen',
      email: 'alice.chen@northstar.io',
      city: 'San Francisco',
      joinedAt: '2024-03-14',
    },
    orders: [
      {
        orderId: 'ORD-9041',
        date: '2026-10-02',
        status: 'completed',
        amount: 420.5,
        items: [
          { sku: 'KB-MECH-75', title: 'Tactile 75% Keyboard', qty: 1, price: 240.5 },
          { sku: 'HUB-TB4', title: 'Thunderbolt 4 Dock', qty: 1, price: 180.0 },
        ],
      },
      {
        orderId: 'ORD-9088',
        date: '2026-10-19',
        status: 'completed',
        amount: 189.0,
        items: [{ sku: 'MS-ERGO', title: 'Precision Wireless Mouse', qty: 2, price: 94.5 }],
      },
      {
        orderId: 'ORD-9120',
        date: '2026-11-04',
        status: 'refunded',
        amount: 129.0,
        items: [{ sku: 'STND-ALU', title: 'Anodized Laptop Stand', qty: 1, price: 129.0 }],
      },
    ],
  },
  {
    id: 'usr_102',
    tier: 'Pro',
    profile: {
      name: 'Marcus Vance',
      email: 'm.vance@studioframe.co',
      city: 'Austin',
      joinedAt: '2025-01-22',
    },
    orders: [
      {
        orderId: 'ORD-9055',
        date: '2026-10-08',
        status: 'completed',
        amount: 799.0,
        items: [{ sku: 'MON-4K27', title: '27" Reference 4K Display', qty: 1, price: 799.0 }],
      },
      {
        orderId: 'ORD-9142',
        date: '2026-11-11',
        status: 'pending',
        amount: 64.0,
        items: [{ sku: 'CBL-USB4', title: 'Braided USB4 Cable 2m', qty: 2, price: 32.0 }],
      },
    ],
  },
  {
    id: 'usr_103',
    tier: 'Pro',
    profile: {
      name: 'Elena Rostova',
      email: 'elena@vervecloud.dev',
      city: 'Seattle',
      joinedAt: '2024-08-09',
    },
    orders: [
      {
        orderId: 'ORD-9072',
        date: '2026-10-14',
        status: 'completed',
        amount: 315.0,
        items: [
          { sku: 'MIC-XLR', title: 'Broadcast Dynamic Mic', qty: 1, price: 250.0 },
          { sku: 'ARM-PRO', title: 'Low-Profile Boom Arm', qty: 1, price: 65.0 },
        ],
      },
    ],
  },
];

export const DEMO_SOURCE_JSON = JSON.stringify(DEMO_SOURCE_DATA, null, 2);

export function createDemoSteps(): TransformStep[] {
  return [
    {
      id: 'step-extract-orders',
      name: 'Extract Orders',
      enabled: true,
      collapsed: false,
      viewMode: 'tree',
      splitRatio: 0.36,
      code: `// Flatten nested orders and attach customer metadata
return data.flatMap((user) =>
  user.orders.map((order) => ({
    orderId: order.orderId,
    customer: user.profile.name,
    tier: user.tier,
    status: order.status,
    amount: order.amount,
    itemCount: order.items.length,
    date: order.date,
  }))
);`,
    },
    {
      id: 'step-completed-revenue',
      name: 'Filter Completed & Sum',
      enabled: true,
      collapsed: false,
      viewMode: 'table',
      splitRatio: 0.48,
      code: `// Filter completed orders & aggregate revenue per customer
const completed = data.filter((o) => o.status === 'completed');

const byCustomer = completed.reduce((acc, order) => {
  const entry = acc[order.customer] ?? {
    customer: order.customer,
    tier: order.tier,
    completedOrders: 0,
    totalSpent: 0,
  };
  entry.completedOrders += 1;
  entry.totalSpent = Number((entry.totalSpent + order.amount).toFixed(2));
  acc[order.customer] = entry;
  return acc;
}, {});

return Object.values(byCustomer).sort((a, b) => b.totalSpent - a.totalSpent);`,
    },
  ];
}

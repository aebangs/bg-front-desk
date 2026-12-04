import { CompanyProfile, Delivery, Visitor } from '../types/frontdesk';

export type ThermalLabelSize = 'standard' | '58mm' | '80mm' | '4x6';

export const THERMAL_LABEL_OPTIONS: Array<{
  id: ThermalLabelSize;
  label: string;
  dimensions: string;
}> = [
  { id: 'standard', label: 'Standard Sheet', dimensions: 'Card Print' },
  { id: '58mm', label: '58mm Thermal', dimensions: '58 × 80mm' },
  { id: '80mm', label: '80mm Thermal', dimensions: '80 × 110mm' },
  { id: '4x6', label: '4×6" Sticker', dimensions: '100 × 150mm' },
];

export function triggerThermalWindowPrint(size: ThermalLabelSize, target: 'visitor' | 'parcel') {
  const root = document.documentElement;
  const classesToRemove = [
    'print-target-visitor',
    'print-target-parcel',
    'print-thermal-58mm',
    'print-thermal-80mm',
    'print-thermal-4x6',
  ];
  root.classList.remove(...classesToRemove);

  root.classList.add(target === 'visitor' ? 'print-target-visitor' : 'print-target-parcel');
  if (size !== 'standard') {
    root.classList.add(`print-thermal-${size}`);
  }

  const cleanup = () => {
    root.classList.remove(...classesToRemove);
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.setTimeout(cleanup, 15000);

  window.print();
}

function buildEscPosVisitorBytes(visitor: Visitor, companyProfile?: CompanyProfile): Uint8Array {
  const brand = (companyProfile?.companyName || 'bg Front Desk').toUpperCase();
  const lines = [
    '\x1B@', // ESC @ Initialize printer
    '\x1Ba\x01', // Center align
    '\x1B!\x18', // Double height/width
    `${brand}\n`,
    '\x1B!\x00', // Normal font
    'VISITOR PASS\n',
    '--------------------------------\n',
    '\x1Ba\x00', // Left align
    `NAME:    ${visitor.fullName}\n`,
    `ORG:     ${visitor.company}\n`,
    `BADGE:   ${visitor.badgeCode} (${visitor.purpose})\n`,
    `HOST:    ${visitor.hostName}\n`,
    `TIME:    ${visitor.checkInTime ?? visitor.expectedTime} (${visitor.expectedDurationMins}m)\n`,
    `NDA:     ${visitor.ndaSigned ? 'VERIFIED' : 'PENDING'}\n`,
    '--------------------------------\n',
    '\x1Ba\x01',
    'bg Soft · +237 683768563\n\n\n\n',
    '\x1DV\x42\x00', // GS V partial cut
  ];
  return new TextEncoder().encode(lines.join(''));
}

function buildEscPosParcelBytes(delivery: Delivery, companyProfile?: CompanyProfile): Uint8Array {
  const brand = (companyProfile?.companyName || 'bg Front Desk').toUpperCase();
  const ref = delivery.referenceCode || delivery.trackingCode;
  const lines = [
    '\x1B@',
    '\x1Ba\x01',
    '\x1B!\x18',
    `${brand}\n`,
    '\x1B!\x00',
    `${(delivery.direction || 'Incoming').toUpperCase()} ROUTING STICKER\n`,
    '--------------------------------\n',
    '\x1B!\x10',
    `REF: ${ref}\n`,
    '\x1B!\x00',
    '\x1Ba\x00',
    `TO:      ${delivery.recipientName}\n`,
    `DEPT:    ${delivery.department}\n`,
    `LEAD:    ${delivery.departmentLeadName}\n`,
    `BAY:     ${delivery.storageBay}\n`,
    `CARRIER: ${delivery.carrier} (${delivery.packageType})\n`,
    `TRACK:   ${delivery.trackingCode}\n`,
    `FROM:    ${delivery.sender}\n`,
    `SUBJECT: ${delivery.subject.slice(0, 40)}\n`,
    '--------------------------------\n',
    '\x1Ba\x01',
    'bg Soft · +237 683768563\n\n\n\n',
    '\x1DV\x42\x00',
  ];
  return new TextEncoder().encode(lines.join(''));
}

interface SerialPortLike {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable?: WritableStream<Uint8Array>;
}

interface UsbDeviceLike {
  open: () => Promise<void>;
  close: () => Promise<void>;
  selectConfiguration: (configurationValue: number) => Promise<void>;
  claimInterface: (interfaceNumber: number) => Promise<void>;
  transferOut: (endpointNumber: number, data: BufferSource) => Promise<unknown>;
  configuration?: {
    interfaces?: Array<{
      interfaceNumber: number;
      alternates?: Array<{
        endpoints?: Array<{ direction: string; endpointNumber: number }>;
      }>;
    }>;
  };
}

export async function dispatchDirectThermalPrinter(params: {
  payload: { kind: 'visitor'; visitor: Visitor } | { kind: 'parcel'; delivery: Delivery };
  companyProfile?: CompanyProfile;
  transport: 'serial' | 'usb';
}): Promise<string> {
  const bytes =
    params.payload.kind === 'visitor'
      ? buildEscPosVisitorBytes(params.payload.visitor, params.companyProfile)
      : buildEscPosParcelBytes(params.payload.delivery, params.companyProfile);

  if (params.transport === 'serial') {
    const navSerial = (navigator as unknown as { serial?: { requestPort: () => Promise<SerialPortLike> } }).serial;
    if (!navSerial) {
      throw new Error(
        'WebSerial is not available in this browser context. Use Thermal Sticker Print instead.'
      );
    }
    const port = await navSerial.requestPort();
    await port.open({ baudRate: 9600 });
    try {
      const writer = port.writable?.getWriter();
      if (!writer) throw new Error('Thermal printer serial stream is not writable.');
      await writer.write(bytes);
      writer.releaseLock();
    } finally {
      await port.close().catch(() => {});
    }
    return 'Dispatched ESC/POS label to connected Serial thermal printer.';
  }

  const navUsb = (
    navigator as unknown as {
      usb?: { requestDevice: (opts: { filters: Array<Record<string, unknown>> }) => Promise<UsbDeviceLike> };
    }
  ).usb;
  if (!navUsb) {
    throw new Error(
      'WebUSB is not available in this browser context. Use Thermal Sticker Print instead.'
    );
  }
  const device = await navUsb.requestDevice({ filters: [] });
  await device.open();
  try {
    if (!device.configuration) {
      await device.selectConfiguration(1);
    }
    const iface = device.configuration?.interfaces?.[0];
    const ifaceNum = iface?.interfaceNumber ?? 0;
    await device.claimInterface(ifaceNum);
    const outEp = iface?.alternates?.[0]?.endpoints?.find((ep) => ep.direction === 'out');
    await device.transferOut(outEp?.endpointNumber ?? 1, bytes.buffer as ArrayBuffer);
  } finally {
    await device.close().catch(() => {});
  }
  return 'Dispatched ESC/POS label to connected USB thermal printer.';
}

import type { NetworkTopology, Scenario } from '../types';
import { cloneTopology, simulateDhcpRenew } from '../sim';
import { EXTRA_SCENARIOS } from './extra';

const scenario1LinkDown: Scenario = {
  id: 'scenario-1-link-down',
  number: 1,
  title: 'สาย/พอร์ตดับ (Link / Port Down)',
  category: 'layer1-link',
  difficulty: 'Beginner',
  ticket:
    'ผู้ใช้แผนกบัญชี (PC-1) แจ้งว่าไม่สามารถเชื่อมต่อเครือข่ายหรือเข้าใช้งานระบบภายในได้เลย ไอคอนเครือข่ายแสดงสถานะขาดการเชื่อมต่อ (Media disconnected) หลังจากมีการย้ายโต๊ะทำงานเมื่อเช้านี้',
  goal: 'ทำให้การเชื่อมต่อ Layer 1 ระหว่าง PC-1 และ SW-1 กลับมาทำงานปกติ และสามารถ ping ไปยัง Gateway (192.168.1.1) และ Server (10.0.0.10 / portal.corp.local) ได้สำเร็จ',
  hints: [
    'เริ่มจากการรันคำสั่ง `ipconfig` บนเครื่อง PC-1 เพื่อดูสถานะของ Network Adapter',
    'สถานะ `Media disconnected` และเส้นเชื่อมสีแดงระหว่าง PC-1 กับ SW-1 บ่งชี้ว่ามีปัญหาที่ Layer 1 (สายหลุดหรือพอร์ตถูกปิด)',
    'คลิกที่อุปกรณ์ SW-1 ในแผนผัง แล้วเปิดใช้งานพอร์ต `fa0/1` (Port Up) ในแผง Inspector',
  ],
  solutionSummary:
    'เปิดใช้งานพอร์ต fa0/1 บนสวิตช์ SW-1 (Admin Up) เพื่อฟื้นฟูการเชื่อมต่อ Layer 1 ระหว่าง PC-1 และ SW-1',
  en: {
    title: 'Link / Port Down',
    ticket:
      'An accounting user (PC-1) reports they cannot connect to the network or any internal system. The network icon shows "Media disconnected" after a desk move this morning.',
    goal: 'Restore Layer 1 connectivity between PC-1 and SW-1 so PC-1 can ping the Gateway (192.168.1.1) and Server (10.0.0.10 / portal.corp.local).',
    hints: [
      'Start by running `ipconfig` on PC-1 to check the network adapter status.',
      '`Media disconnected` and the red link between PC-1 and SW-1 indicate a Layer 1 issue (unplugged cable or disabled switch port).',
      'Click SW-1 on the topology map and enable port `fa0/1` (Port Up) in the Inspector panel.',
    ],
    solutionSummary:
      'Enable port fa0/1 on switch SW-1 (Admin Up) to restore Layer 1 connectivity between PC-1 and SW-1.',
    checkDescriptions: {
      's1-ping-gw': 'PC-1 can ping Default Gateway (192.168.1.1)',
      's1-ping-srv': 'PC-1 can ping server SRV-1 (10.0.0.10)',
      's1-ping-host': 'PC-1 can reach portal.corp.local',
    },
    deviceNotes: {
      'pc-1': 'Accounting user PC (connected to SW-1 port fa0/1)',
      'sw-1': 'Layer 2 Access Switch (port fa0/1 connects to PC-1)',
      'rtr-1': 'Core Router linking LAN (192.168.1.0/24) and Server (10.0.0.0/24)',
      'srv-1': 'Core Server (DHCP / DNS / Intranet Web)',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 110,
        y: 200,
        gateway: '192.168.1.1',
        dnsServer: '10.0.0.10',
        dhcpEnabled: true,
        notes: 'เครื่องผู้ใช้แผนกบัญชี (เชื่อมต่อเข้าพอร์ต fa0/1 ของ SW-1)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:01:00:01',
            ip: '192.168.1.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 300,
        y: 200,
        notes: 'Access Switch ชั้น 2 (พอร์ต fa0/1 ต่อกับ PC-1)',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:01:01:01',
            adminUp: false,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:01:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 500,
        y: 200,
        notes: 'Core Router เชื่อมระหว่างวง LAN (192.168.1.0/24) กับ Server (10.0.0.0/24)',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:01:02:00',
            ip: '192.168.1.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:01:02:01',
            ip: '10.0.0.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 690,
        y: 200,
        gateway: '10.0.0.1',
        dnsServer: '10.0.0.10',
        notes: 'Core Server (DHCP / DNS / Intranet Web)',
        dhcpConfig: {
          enabled: true,
          poolStart: '192.168.1.10',
          poolEnd: '192.168.1.100',
          subnetMask: '255.255.255.0',
          gateway: '192.168.1.1',
          dnsServer: '10.0.0.10',
        },
        dnsRecords: [{ hostname: 'portal.corp.local', ip: '10.0.0.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:01:03:01',
            ip: '10.0.0.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
        label: 'LAN Access',
      },
      {
        id: 'link-2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
        label: 'Uplink',
      },
      {
        id: 'link-3',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
        label: 'Server Link',
      },
    ],
  },
  checks: [
    {
      id: 's1-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.1.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.1.1',
      expectSuccess: true,
    },
    {
      id: 's1-ping-srv',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.0.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.0.10',
      expectSuccess: true,
    },
    {
      id: 's1-ping-host',
      description: 'PC-1 สามารถเข้าถึง portal.corp.local ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'portal.corp.local',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const sw = next.devices.find((d) => d.id === 'sw-1');
    const port = sw?.interfaces.find((i) => i.id === 'fa0/1');
    if (port) {
      port.adminUp = true;
    }
    const pc = next.devices.find((d) => d.id === 'pc-1');
    const pcIface = pc?.interfaces.find((i) => i.id === 'eth0');
    if (pcIface) {
      pcIface.adminUp = true;
    }
    const link = next.links.find((l) => l.id === 'link-1');
    if (link) {
      link.up = true;
    }
    return next;
  },
};

const scenario2SubnetMask: Scenario = {
  id: 'scenario-2-subnet-mask',
  number: 2,
  title: 'Subnet Mask ผิด (Wrong Subnet Mask)',
  category: 'subnet-mask',
  difficulty: 'Beginner',
  ticket:
    'พนักงานใหม่ตั้งค่า Static IP ให้เครื่อง PC-1 เอง หลังจากนั้นไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ SRV-1 (10.0.1.10) หรือแม้แต่ Default Gateway (192.168.10.1) ได้ ทั้งที่ไฟพอร์ตสวิตช์ติดปกติ',
  goal: 'แก้ไขค่า Subnet Mask บน PC-1 ให้ตรงกับวงเครือข่าย 192.168.10.0/24 เพื่อให้เชื่อมต่อ Gateway (192.168.10.1) และ SRV-1 (10.0.1.10) ได้สำเร็จ',
  hints: [
    'ใช้คำสั่ง `ipconfig` บน PC-1 แล้วลอง `ping 192.168.10.1` เพื่อทดสอบการเชื่อมต่อกับ Default Gateway',
    'เปรียบเทียบ Subnet Mask ของ PC-1 (255.255.255.240 หรือ /28) กับพอร์ต gi0/0 ของ RTR-1 (255.255.255.0 หรือ /24) จะพบว่า 192.168.10.20/28 อยู่คนละซับเน็ตกับ 192.168.10.1',
    'คลิกที่ PC-1 แล้วแก้ Subnet Mask ของพอร์ต eth0 เป็น `255.255.255.0`',
  ],
  solutionSummary:
    'เปลี่ยน Subnet Mask ของ PC-1 จาก 255.255.255.240 เป็น 255.255.255.0 เพื่อให้ PC-1 อยู่ในซับเน็ตเดียวกับ Default Gateway (192.168.10.1)',
  en: {
    title: 'Wrong Subnet Mask',
    ticket:
      'A new employee manually configured a static IP on PC-1 and now cannot reach SRV-1 (10.0.1.10) or even the Default Gateway (192.168.10.1), even though the switch link light is green.',
    goal: 'Fix the Subnet Mask on PC-1 to match the 192.168.10.0/24 network so it can reach Gateway (192.168.10.1) and SRV-1 (10.0.1.10).',
    hints: [
      'Run `ipconfig` on PC-1 and try `ping 192.168.10.1` to test connectivity to the Default Gateway.',
      'Compare PC-1\'s subnet mask (255.255.255.240 /28) with RTR-1 gi0/0 (255.255.255.0 /24) — 192.168.10.20/28 is in a different subnet from 192.168.10.1.',
      'Click PC-1 and change eth0\'s Subnet Mask to `255.255.255.0`.',
    ],
    solutionSummary:
      'Change PC-1\'s Subnet Mask from 255.255.255.240 to 255.255.255.0 so it shares the same subnet as Default Gateway (192.168.10.1).',
    checkDescriptions: {
      's2-ping-gw': 'PC-1 can ping Default Gateway (192.168.10.1)',
      's2-ping-srv': 'PC-1 can ping server SRV-1 (10.0.1.10)',
    },
    deviceNotes: {
      'pc-1': 'Configured with a manual Static IP',
      'sw-1': 'Access Switch for 192.168.10.0/24',
      'rtr-1': 'Gateway for 192.168.10.0/24 and 10.0.1.0/24',
      'srv-1': 'ERP & DNS Server',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 110,
        y: 200,
        gateway: '192.168.10.1',
        dnsServer: '10.0.1.10',
        dhcpEnabled: false,
        notes: 'ตั้งค่า Static IP ด้วยตนเอง',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:02:00:01',
            ip: '192.168.10.20',
            subnetMask: '255.255.255.240',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 300,
        y: 200,
        notes: 'Access Switch วง 192.168.10.0/24',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:02:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:02:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 500,
        y: 200,
        notes: 'Gateway ของวง 192.168.10.0/24 และ 10.0.1.0/24',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:02:02:00',
            ip: '192.168.10.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:02:02:01',
            ip: '10.0.1.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 690,
        y: 200,
        gateway: '10.0.1.1',
        dnsServer: '10.0.1.10',
        notes: 'ERP & DNS Server',
        dnsRecords: [{ hostname: 'erp.corp.local', ip: '10.0.1.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:02:03:01',
            ip: '10.0.1.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's2-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.10.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.10.1',
      expectSuccess: true,
    },
    {
      id: 's2-ping-srv',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.1.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.1.10',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const pc = next.devices.find((d) => d.id === 'pc-1');
    const eth0 = pc?.interfaces.find((i) => i.id === 'eth0');
    if (eth0) {
      eth0.subnetMask = '255.255.255.0';
    }
    return next;
  },
};

const scenario3DefaultGateway: Scenario = {
  id: 'scenario-3-default-gateway',
  number: 3,
  title: 'Default Gateway ผิด (Wrong Default Gateway)',
  category: 'default-gateway',
  difficulty: 'Beginner',
  ticket:
    'ผู้ใช้เครื่อง PC-1 แจ้งว่ายังสามารถส่งไฟล์แชร์กับเครื่องเพื่อนร่วมงาน PC-2 (192.168.20.16) ในแผนกเดียวกันได้ปกติ แต่ไม่สามารถเข้าใช้งานเซิร์ฟเวอร์ SRV-1 (10.0.2.10) ที่อยู่คนละเครือข่ายได้',
  goal: 'แก้ไขค่า Default Gateway ของ PC-1 ให้ชี้ไปยัง Router (192.168.20.1) เพื่อให้เข้าถึงเซิร์ฟเวอร์ SRV-1 (10.0.2.10) ได้สำเร็จ',
  hints: [
    'ลองทดสอบ `ping 192.168.20.16` (PC-2) เทียบกับ `ping 10.0.2.10` (SRV-1) และใช้ `tracert 10.0.2.10`',
    'ในเมื่อสื่อสารภายใน LAN เดียวกันได้แต่ออกนอกวงไม่ได้ ให้ใช้ `ipconfig` เช็กค่า Default Gateway ของ PC-1 เทียบกับ IP พอร์ต LAN ของ RTR-1',
    'คลิกที่ PC-1 แล้วเปลี่ยน Default Gateway จาก `192.168.20.254` เป็น `192.168.20.1`',
  ],
  solutionSummary:
    'แก้ไข Default Gateway ของ PC-1 จาก 192.168.20.254 เป็น 192.168.20.1 (IP ของ RTR-1) เพื่อให้แพ็กเก็ตออกนอกวง LAN ไปยัง 10.0.2.0/24 ได้',
  en: {
    title: 'Wrong Default Gateway',
    ticket:
      'The user on PC-1 can still share files with coworker PC-2 (192.168.20.16) on the same LAN, but cannot reach server SRV-1 (10.0.2.10) on another subnet.',
    goal: 'Fix the Default Gateway on PC-1 to point to the router (192.168.20.1) so it can reach SRV-1 (10.0.2.10).',
    hints: [
      'Compare `ping 192.168.20.16` (PC-2) with `ping 10.0.2.10` (SRV-1) and run `tracert 10.0.2.10`.',
      'Since local LAN traffic works while remote traffic fails, run `ipconfig` and compare PC-1\'s Default Gateway with RTR-1\'s LAN interface IP.',
      'Click PC-1 and change its Default Gateway from `192.168.20.254` to `192.168.20.1`.',
    ],
    solutionSummary:
      'Change PC-1\'s Default Gateway from 192.168.20.254 to 192.168.20.1 (RTR-1) so packets can leave the LAN for 10.0.2.0/24.',
    checkDescriptions: {
      's3-ping-local': 'PC-1 can still communicate with PC-2 (192.168.20.16) on the local LAN',
      's3-ping-srv': 'PC-1 can reach SRV-1 (10.0.2.10) across subnets',
    },
    deviceNotes: {
      'pc-1': 'PC having trouble reaching remote subnets',
      'pc-2': 'Coworker PC on the same LAN (working normally)',
      'sw-1': 'Marketing Access Switch',
      'rtr-1': 'Default Gateway for 192.168.20.0/24 is 192.168.20.1',
      'srv-1': 'HR Application & DNS Server',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 110,
        y: 120,
        gateway: '192.168.20.254',
        dnsServer: '10.0.2.10',
        dhcpEnabled: false,
        notes: 'เครื่องที่มีปัญหาเชื่อมต่อข้ามเครือข่าย',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:03:00:01',
            ip: '192.168.20.15',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'pc-2',
        name: 'PC-2',
        type: 'pc',
        x: 110,
        y: 280,
        gateway: '192.168.20.1',
        dnsServer: '10.0.2.10',
        dhcpEnabled: true,
        notes: 'เครื่องเพื่อนร่วมงานในวง LAN เดียวกัน (ใช้งานได้ปกติ)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:03:00:02',
            ip: '192.168.20.16',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 300,
        y: 200,
        notes: 'Access Switch แผนกการตลาด',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:03:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:03:01:02',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:03:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 500,
        y: 200,
        notes: 'Default Gateway ของวง 192.168.20.0/24 คือ 192.168.20.1',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:03:02:00',
            ip: '192.168.20.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:03:02:01',
            ip: '10.0.2.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 690,
        y: 200,
        gateway: '10.0.2.1',
        dnsServer: '10.0.2.10',
        notes: 'HR Application & DNS Server',
        dnsRecords: [{ hostname: 'hr.corp.local', ip: '10.0.2.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:03:03:01',
            ip: '10.0.2.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'pc-2',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/2',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's3-ping-local',
      description: 'PC-1 ยังสามารถสื่อสารกับ PC-2 (192.168.20.16) ใน LAN เดียวกันได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.20.16',
      expectSuccess: true,
    },
    {
      id: 's3-ping-srv',
      description: 'PC-1 สามารถเชื่อมต่อข้ามเครือข่ายไปยัง SRV-1 (10.0.2.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.2.10',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const pc = next.devices.find((d) => d.id === 'pc-1');
    if (pc) {
      pc.gateway = '192.168.20.1';
    }
    return next;
  },
};

const scenario4WrongDns: Scenario = {
  id: 'scenario-4-dns',
  number: 4,
  title: 'DNS ชี้ผิด (Wrong DNS Server)',
  category: 'dns',
  difficulty: 'Beginner',
  ticket:
    'ผู้ใช้เครื่อง PC-1 แจ้งว่าเปิดเว็บภายใน `intranet.corp.local` ไม่ได้ เบราว์เซอร์แจ้งว่าหาชื่อโดเมนไม่พบ แต่เมื่อลองเข้าผ่าน IP `10.0.3.80` โดยตรงกลับเปิดใช้งานได้ปกติ',
  goal: 'แก้ไขค่า DNS Server บน PC-1 ให้ชี้ไปยัง DNS-1 (10.0.3.53) เพื่อให้แปลงชื่อ `intranet.corp.local` และ `files.corp.local` รวมถึง ping ผ่านชื่อโฮสต์ได้สำเร็จ',
  hints: [
    'ลอง `ping 10.0.3.80` เทียบกับ `ping intranet.corp.local` แล้วรัน `nslookup intranet.corp.local` เพื่อดูว่าถามไปยัง DNS Server หมายเลขใด',
    'ใช้ `ipconfig /all` บน PC-1 จะพบว่า DNS Server ชี้ไปที่ `10.0.3.99` ซึ่งไม่มีอยู่จริง ให้ตรวจดู IP ที่แท้จริงของ DNS-1 ในแผนผัง',
    'คลิกที่ PC-1 แล้วเปลี่ยนค่า DNS Server จาก `10.0.3.99` เป็น `10.0.3.53`',
  ],
  solutionSummary:
    'เปลี่ยนค่า DNS Server ของ PC-1 จาก 10.0.3.99 เป็น 10.0.3.53 ซึ่งเป็น IP ของ DNS-1 เพื่อให้สามารถแปลงชื่อโฮสต์ภายในองค์กรได้',
  en: {
    title: 'Wrong DNS Server',
    ticket:
      'The user on PC-1 cannot open `intranet.corp.local` — the browser reports the domain cannot be found. Accessing IP `10.0.3.80` directly works fine.',
    goal: 'Fix the DNS Server on PC-1 to point to DNS-1 (10.0.3.53) so `intranet.corp.local` and `files.corp.local` resolve and ping succeeds by hostname.',
    hints: [
      'Compare `ping 10.0.3.80` with `ping intranet.corp.local`, then run `nslookup intranet.corp.local` to see which DNS server is queried.',
      'Run `ipconfig /all` on PC-1 — DNS Server points to non-existent `10.0.3.99`. Check the actual IP of DNS-1 on the map.',
      'Click PC-1 and change DNS Server from `10.0.3.99` to `10.0.3.53`.',
    ],
    solutionSummary:
      'Change PC-1\'s DNS Server from 10.0.3.99 to 10.0.3.53 (DNS-1) so internal hostnames resolve properly.',
    checkDescriptions: {
      's4-dns-intranet': 'Resolve intranet.corp.local to 10.0.3.80',
      's4-dns-files': 'Resolve files.corp.local to 10.0.3.81',
      's4-ping-intranet': 'PC-1 can ping intranet.corp.local',
    },
    deviceNotes: {
      'pc-1': 'DNS Server manually configured with wrong IP',
      'sw-1': 'User-side Access Switch',
      'rtr-1': 'Router linking LAN (192.168.30.0/24) and Server Farm (10.0.3.0/24)',
      'sw-2': 'Server Farm Switch (10.0.3.0/24)',
      'dns-1': 'Internal DNS & DHCP Server',
      'web-1': 'Intranet Web Server (intranet.corp.local)',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 90,
        y: 200,
        gateway: '192.168.30.1',
        dnsServer: '10.0.3.99',
        dhcpEnabled: false,
        notes: 'ตั้งค่า DNS Server แบบ Manual ไว้ผิด IP',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:04:00:01',
            ip: '192.168.30.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 225,
        y: 200,
        notes: 'Access Switch ฝั่งผู้ใช้',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:04:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:04:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 375,
        y: 200,
        notes: 'Router เชื่อมวง LAN (192.168.30.0/24) กับ Server Farm (10.0.3.0/24)',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:04:02:00',
            ip: '192.168.30.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:04:02:01',
            ip: '10.0.3.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-2',
        name: 'SW-2',
        type: 'switch',
        x: 525,
        y: 200,
        notes: 'Server Farm Switch (10.0.3.0/24)',
        interfaces: [
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:04:03:24',
            adminUp: true,
          },
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:04:03:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:04:03:02',
            adminUp: true,
          },
        ],
      },
      {
        id: 'dns-1',
        name: 'DNS-1',
        type: 'server',
        x: 690,
        y: 115,
        gateway: '10.0.3.1',
        dnsServer: '10.0.3.53',
        notes: 'Internal DNS & DHCP Server',
        dhcpConfig: {
          enabled: true,
          poolStart: '192.168.30.10',
          poolEnd: '192.168.30.200',
          subnetMask: '255.255.255.0',
          gateway: '192.168.30.1',
          dnsServer: '10.0.3.53',
        },
        dnsRecords: [
          { hostname: 'intranet.corp.local', ip: '10.0.3.80' },
          { hostname: 'files.corp.local', ip: '10.0.3.81' },
        ],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:04:04:01',
            ip: '10.0.3.53',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'web-1',
        name: 'WEB-1',
        type: 'server',
        x: 690,
        y: 285,
        gateway: '10.0.3.1',
        dnsServer: '10.0.3.53',
        notes: 'Intranet Web Server (intranet.corp.local)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:04:05:01',
            ip: '10.0.3.80',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/24',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/1',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-5',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'web-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's4-dns-intranet',
      description: 'แปลงชื่อ intranet.corp.local เป็น 10.0.3.80 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'intranet.corp.local',
      expectedIp: '10.0.3.80',
    },
    {
      id: 's4-dns-files',
      description: 'แปลงชื่อ files.corp.local เป็น 10.0.3.81 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'files.corp.local',
      expectedIp: '10.0.3.81',
    },
    {
      id: 's4-ping-intranet',
      description: 'PC-1 สามารถ ping ไปยัง intranet.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'intranet.corp.local',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const pc = next.devices.find((d) => d.id === 'pc-1');
    if (pc) {
      pc.dnsServer = '10.0.3.53';
    }
    return next;
  },
};

const scenario5IpConflict: Scenario = {
  id: 'scenario-5-ip-conflict',
  number: 5,
  title: 'IP ชนกัน (Duplicate IP Conflict)',
  category: 'ip-conflict',
  difficulty: 'Intermediate',
  ticket:
    'ผู้ใช้เครื่อง PC-1 แจ้งว่ามีหน้าต่างเตือน IP address conflict และไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ SRV-1 (10.0.4.10) ได้ หลังจากมีการนำเครื่อง PC-2 เข้ามาเสียบสาย LAN ในห้องทำงานเดียวกัน',
  goal: 'ขจัดปัญหา IP Address ซ้ำซ้อนในวง 192.168.40.0/24 และทำให้ทั้ง PC-1 และ PC-2 สามารถเชื่อมต่อ SRV-1 (10.0.4.10) ได้ปกติ',
  hints: [
    'รันคำสั่ง `ipconfig /all` และ `arp -a` บนเครื่อง PC-1 เพื่อตรวจหาคำเตือน IP Conflict หรือแท็ก `[CONFLICT]`',
    'ตรวจสอบ IP ของ PC-1 และ PC-2 จะเห็นว่าทั้งสองเครื่องใช้ `192.168.40.10` ซ้ำกัน สามารถดูช่วง IP ที่ว่างได้จาก DHCP Pool บน SRV-1',
    'คลิกที่ PC-1 แล้วเปลี่ยน IP Address เป็น IP ที่ยังไม่ถูกใช้งานในวง 192.168.40.0/24 เช่น `192.168.40.25`',
  ],
  solutionSummary:
    'เปลี่ยน IP Address ของ PC-1 จาก 192.168.40.10 เป็น 192.168.40.25 เพื่อแก้ปัญหา IP ชนกับ PC-2',
  en: {
    title: 'Duplicate IP Conflict',
    ticket:
      'The user on PC-1 sees an "IP address conflict" warning and cannot reach SRV-1 (10.0.4.10) ever since PC-2 was plugged into the same office room.',
    goal: 'Eliminate the duplicate IP conflict in 192.168.40.0/24 so both PC-1 and PC-2 can reach SRV-1 (10.0.4.10).',
    hints: [
      'Run `ipconfig /all` and `arp -a` on PC-1 to look for IP conflict warnings or `[CONFLICT]` tags.',
      'Both PC-1 and PC-2 are using `192.168.40.10`. Check the DHCP pool range on SRV-1 for an unused address.',
      'Click PC-1 and change its IP address to an unused IP in 192.168.40.0/24, such as `192.168.40.25`.',
    ],
    solutionSummary:
      'Change PC-1\'s IP address from 192.168.40.10 to 192.168.40.25 to resolve the conflict with PC-2.',
    checkDescriptions: {
      's5-no-conflict': 'No duplicate IP conflict in the network',
      's5-ping-pc1': 'PC-1 can ping SRV-1 (10.0.4.10)',
      's5-ping-pc2': 'PC-2 can ping SRV-1 (10.0.4.10)',
    },
    deviceNotes: {
      'pc-1': 'Configured with static IP 192.168.40.10 (conflicts with PC-2)',
      'pc-2': 'Also using IP 192.168.40.10',
      'sw-1': 'Access Switch for 192.168.40.0/24',
      'rtr-1': 'Router linking LAN 192.168.40.0/24 and Server 10.0.4.0/24',
      'srv-1': 'DHCP & DNS Server (pool range: 192.168.40.20 - 192.168.40.100)',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 110,
        y: 120,
        gateway: '192.168.40.1',
        dnsServer: '10.0.4.10',
        dhcpEnabled: false,
        notes: 'ตั้ง Static IP 192.168.40.10 ไว้ (ซ้ำกับ PC-2)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:05:00:01',
            ip: '192.168.40.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'pc-2',
        name: 'PC-2',
        type: 'pc',
        x: 110,
        y: 280,
        gateway: '192.168.40.1',
        dnsServer: '10.0.4.10',
        dhcpEnabled: true,
        notes: 'เครื่องที่ใช้งาน IP 192.168.40.10 อยู่เช่นกัน',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:05:00:02',
            ip: '192.168.40.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 300,
        y: 200,
        notes: 'Access Switch วง 192.168.40.0/24',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:05:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:05:01:02',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:05:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 500,
        y: 200,
        notes: 'Router เชื่อมวง LAN 192.168.40.0/24 กับ Server 10.0.4.0/24',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:05:02:00',
            ip: '192.168.40.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:05:02:01',
            ip: '10.0.4.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 690,
        y: 200,
        gateway: '10.0.4.1',
        dnsServer: '10.0.4.10',
        notes: 'DHCP & DNS Server (ช่วงแจก IP: 192.168.40.20 - 192.168.40.100)',
        dhcpConfig: {
          enabled: true,
          poolStart: '192.168.40.20',
          poolEnd: '192.168.40.100',
          subnetMask: '255.255.255.0',
          gateway: '192.168.40.1',
          dnsServer: '10.0.4.10',
        },
        dnsRecords: [{ hostname: 'srv.corp.local', ip: '10.0.4.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:05:03:01',
            ip: '10.0.4.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'pc-2',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/2',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's5-no-conflict',
      description: 'ไม่มีปัญหา IP Address ซ้ำซ้อน (IP Conflict) ในเครือข่าย',
      type: 'no-ip-conflict',
    },
    {
      id: 's5-ping-pc1',
      description: 'PC-1 สามารถ ping ไปยัง SRV-1 (10.0.4.10) ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.4.10',
      expectSuccess: true,
    },
    {
      id: 's5-ping-pc2',
      description: 'PC-2 สามารถ ping ไปยัง SRV-1 (10.0.4.10) ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-2',
      target: '10.0.4.10',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const pc1 = next.devices.find((d) => d.id === 'pc-1');
    const eth0 = pc1?.interfaces.find((i) => i.id === 'eth0');
    if (eth0) {
      eth0.ip = '192.168.40.25';
    }
    return next;
  },
};

const scenario6Firewall: Scenario = {
  id: 'scenario-6-firewall',
  number: 6,
  title: 'Firewall บล็อกทราฟฟิก (Firewall Blocking Traffic)',
  category: 'firewall',
  difficulty: 'Intermediate',
  ticket:
    'หลังจากทีมดูแลระบบปรับปรุงกฎ Firewall เมื่อคืน ผู้ใช้เครื่อง PC-1 ยังสามารถแปลงชื่อ `app.corp.local` ได้ IP `10.0.5.10` ปกติ แต่ไม่สามารถ ping หรือเปิดใช้งานแอปพลิเคชันบน SRV-1 (`app.corp.local`) ได้เลย',
  goal: 'ตรวจสอบและแก้ไขกฎบน FW-1 ที่บล็อกทราฟฟิกจากวง LAN (192.168.50.0/24) ไปยัง SRV-1 (10.0.5.10) เพื่อให้เข้าถึง `app.corp.local` ได้ทั้ง ICMP และ HTTP',
  hints: [
    'รัน `nslookup app.corp.local` (จะสำเร็จ) จากนั้นลอง `ping app.corp.local` และ `tracert 10.0.5.10` เพื่อดูว่าทราฟฟิกไปหยุดที่อุปกรณ์ใด',
    'ทราฟฟิกถูกบล็อกที่ไฟร์วอลล์ FW-1 ซึ่งประมวลผลกฎเรียงจากบนลงล่าง (First-Match) คลิกที่ FW-1 เพื่อตรวจดูกฎในแผง Inspector',
    'ปิดการใช้งาน (Disable) กฎ `fw-r2` (DENY 192.168.50.0/24 -> 10.0.5.10) หรือเปลี่ยน Action เป็น ALLOW เพื่อให้ทราฟฟิกผ่านไปยัง SRV-1 ได้',
  ],
  solutionSummary:
    'ปิดการใช้งานกฎ fw-r2 (DENY 192.168.50.0/24 -> 10.0.5.10) บน FW-1 เพื่อให้ทราฟฟิกจาก LAN ผ่านกฎ fw-r3 (ALLOW) ไปยัง SRV-1 (app.corp.local) ได้',
  en: {
    title: 'Firewall Blocking Traffic',
    ticket:
      'After last night\'s firewall rule update, PC-1 can still resolve `app.corp.local` to `10.0.5.10`, but cannot ping or open the application on SRV-1 (`app.corp.local`).',
    goal: 'Inspect and fix the FW-1 rule blocking traffic from LAN (192.168.50.0/24) to SRV-1 (10.0.5.10) so both ICMP and HTTP reach `app.corp.local`.',
    hints: [
      'Run `nslookup app.corp.local` (succeeds), then try `ping app.corp.local` and `tracert 10.0.5.10` to find where traffic stops.',
      'Traffic is blocked by FW-1, which evaluates rules top-down (first-match). Click FW-1 to review the rules in Inspector.',
      'Disable rule `fw-r2` (DENY 192.168.50.0/24 -> 10.0.5.10) or change its action to ALLOW so traffic reaches SRV-1.',
    ],
    solutionSummary:
      'Disable rule fw-r2 (DENY 192.168.50.0/24 -> 10.0.5.10) on FW-1 so LAN traffic matches fw-r3 (ALLOW) to SRV-1 (app.corp.local).',
    checkDescriptions: {
      's6-dns-app': 'Resolve app.corp.local to 10.0.5.10',
      's6-ping-app': 'PC-1 can ping app.corp.local (10.0.5.10)',
      's6-http-srv': 'PC-1 can send HTTP traffic to SRV-1 (10.0.5.10)',
    },
    deviceNotes: {
      'pc-1': 'LAN user PC (192.168.50.0/24)',
      'sw-1': 'LAN Access Switch',
      'fw-1': 'Perimeter Firewall between LAN (192.168.50.0/24) and Server Zone (10.0.5.0/24)',
      'sw-2': 'Server Zone Switch (10.0.5.0/24)',
      'dns-1': 'Internal DNS Server',
      'srv-1': 'Internal Application Server (app.corp.local)',
    },
    firewallRuleDescriptions: {
      'fw-r1': 'Allow LAN DNS queries to DNS-1',
      'fw-r2': 'Temporary maintenance block to SRV-1',
      'fw-r3': 'Allow LAN users to Server Zone',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 90,
        y: 200,
        gateway: '192.168.50.1',
        dnsServer: '10.0.5.53',
        dhcpEnabled: true,
        notes: 'เครื่องผู้ใช้ฝั่ง LAN (192.168.50.0/24)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:06:00:01',
            ip: '192.168.50.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 225,
        y: 200,
        notes: 'LAN Access Switch',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:06:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:06:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'fw-1',
        name: 'FW-1',
        type: 'firewall',
        x: 375,
        y: 200,
        firewallDefaultAction: 'deny',
        notes: 'Perimeter Firewall กั้นระหว่าง LAN (192.168.50.0/24) และ Server Zone (10.0.5.0/24)',
        firewallRules: [
          {
            id: 'fw-r1',
            enabled: true,
            action: 'allow',
            protocol: 'dns',
            source: '192.168.50.0/24',
            destination: '10.0.5.53',
            description: 'Allow LAN DNS queries to DNS-1',
          },
          {
            id: 'fw-r2',
            enabled: true,
            action: 'deny',
            protocol: 'any',
            source: '192.168.50.0/24',
            destination: '10.0.5.10',
            description: 'Temporary maintenance block to SRV-1',
          },
          {
            id: 'fw-r3',
            enabled: true,
            action: 'allow',
            protocol: 'any',
            source: '192.168.50.0/24',
            destination: '10.0.5.0/24',
            description: 'Allow LAN users to Server Zone',
          },
        ],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:06:02:00',
            ip: '192.168.50.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'eth1',
            name: 'eth1',
            mac: '00:1A:2B:06:02:01',
            ip: '10.0.5.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-2',
        name: 'SW-2',
        type: 'switch',
        x: 525,
        y: 200,
        notes: 'Server Zone Switch (10.0.5.0/24)',
        interfaces: [
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:06:03:24',
            adminUp: true,
          },
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:06:03:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:06:03:02',
            adminUp: true,
          },
        ],
      },
      {
        id: 'dns-1',
        name: 'DNS-1',
        type: 'server',
        x: 690,
        y: 115,
        gateway: '10.0.5.1',
        dnsServer: '10.0.5.53',
        notes: 'Internal DNS Server',
        dnsRecords: [{ hostname: 'app.corp.local', ip: '10.0.5.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:06:04:01',
            ip: '10.0.5.53',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 690,
        y: 285,
        gateway: '10.0.5.1',
        dnsServer: '10.0.5.53',
        notes: 'Internal Application Server (app.corp.local)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:06:05:01',
            ip: '10.0.5.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'fw-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'fw-1',
        fromInterfaceId: 'eth1',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/24',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/1',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-5',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's6-dns-app',
      description: 'แปลงชื่อ app.corp.local เป็น 10.0.5.10 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'app.corp.local',
      expectedIp: '10.0.5.10',
    },
    {
      id: 's6-ping-app',
      description: 'PC-1 สามารถ ping ไปยัง app.corp.local (10.0.5.10) ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'app.corp.local',
      expectSuccess: true,
    },
    {
      id: 's6-http-srv',
      description: 'PC-1 สามารถส่งทราฟฟิก HTTP ไปยัง SRV-1 (10.0.5.10) ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: '10.0.5.10',
      protocol: 'http',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const fw = next.devices.find((d) => d.id === 'fw-1');
    const blockRule = fw?.firewallRules?.find((r) => r.id === 'fw-r2');
    if (blockRule) {
      blockRule.enabled = false;
    }
    return next;
  },
};

const scenario7DhcpApipa: Scenario = {
  id: 'scenario-7-dhcp-apipa',
  number: 7,
  title: 'APIPA / DHCP ล่ม (DHCP Disabled / 169.254.x.x)',
  category: 'dhcp-apipa',
  difficulty: 'Beginner',
  ticket:
    'ผู้ใช้เครื่อง PC-1 แจ้งว่าเพิ่งเปิดเครื่องตอนเช้าแล้วเชื่อมต่อระบบอีเมล (mail.corp.local) หรือเครือข่ายไม่ได้เลย ตรวจสอบเบื้องต้นพบว่า IP เป็น 169.254.10.15 และไม่มี Default Gateway',
  goal: 'เปิดใช้งานบริการ DHCP บน DHCP-1 และต่ออายุ IP (`ipconfig /renew`) บน PC-1 เพื่อให้ได้รับ IP ในวง 192.168.70.0/24 และสามารถ ping Gateway (192.168.70.1), SRV-1 (10.0.7.10) และ mail.corp.local ได้สำเร็จ',
  hints: [
    'รัน `ipconfig /all` บน PC-1 จะเห็น IP ขึ้นต้นด้วย `169.254.x.x` (APIPA) และไม่มี Default Gateway ซึ่งเป็นอาการเมื่อขอ IP จาก DHCP Server ไม่สำเร็จ',
    'ลองรัน `ipconfig /renew` บน PC-1 จะพบว่าติดต่อ DHCP Server ไม่ได้ จากนั้นคลิกตรวจสอบอุปกรณ์ `DHCP-1` ในแผนผัง',
    'เปิดใช้งานบริการ DHCP (Enabled) บน `DHCP-1` ในแผง Inspector แล้วกด `Renew DHCP` หรือรันคำสั่ง `ipconfig /renew` บน PC-1',
  ],
  solutionSummary:
    'เปิดใช้งาน DHCP Service บน DHCP-1 แล้วรัน ipconfig /renew บน PC-1 เพื่อให้ได้รับ IP 192.168.70.50/24, Gateway 192.168.70.1 และ DNS 10.0.7.10',
  en: {
    title: 'APIPA / DHCP Disabled (169.254.x.x)',
    ticket:
      'A user turned on PC-1 this morning and cannot reach email (`mail.corp.local`) or the network. Initial checks show an IP of 169.254.10.15 with no Default Gateway.',
    goal: 'Enable the DHCP service on DHCP-1 and renew the lease (`ipconfig /renew`) on PC-1 so it gets a 192.168.70.0/24 address and reaches Gateway (192.168.70.1), SRV-1 (10.0.7.10), and `mail.corp.local`.',
    hints: [
      'Run `ipconfig /all` on PC-1 — the `169.254.x.x` (APIPA) address with no gateway means DHCP could not be reached.',
      'Run `ipconfig /renew` on PC-1 to confirm DHCP is unreachable, then inspect `DHCP-1` on the topology map.',
      'Enable DHCP Service on `DHCP-1` in the Inspector panel, then click `Renew DHCP` or run `ipconfig /renew` on PC-1.',
    ],
    solutionSummary:
      'Enable DHCP Service on DHCP-1 and run ipconfig /renew on PC-1 to lease 192.168.70.50/24 with Gateway 192.168.70.1 and DNS 10.0.7.10.',
    checkDescriptions: {
      's7-ping-gw': 'PC-1 can ping Default Gateway (192.168.70.1)',
      's7-ping-srv': 'PC-1 can ping server SRV-1 (10.0.7.10)',
      's7-ping-mail': 'PC-1 can reach mail.corp.local',
    },
    deviceNotes: {
      'pc-1': 'DHCP client stuck on APIPA (169.254.10.15)',
      'sw-1': 'Access Switch for 192.168.70.0/24',
      'dhcp-1': 'LAN DHCP Server (service disabled after system update)',
      'rtr-1': 'Gateway for 192.168.70.0/24 and 10.0.7.0/24',
      'srv-1': 'Mail & Internal DNS Server (mail.corp.local)',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 100,
        y: 200,
        gateway: '',
        dnsServer: '',
        dhcpEnabled: true,
        notes: 'ตั้งรับ IP แบบ DHCP แต่ตกไปใช้ APIPA (169.254.10.15)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:07:00:01',
            ip: '169.254.10.15',
            subnetMask: '255.255.0.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 270,
        y: 200,
        notes: 'Access Switch วง 192.168.70.0/24',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:07:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:07:01:02',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:07:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'dhcp-1',
        name: 'DHCP-1',
        type: 'server',
        x: 440,
        y: 285,
        gateway: '192.168.70.1',
        dnsServer: '10.0.7.10',
        notes: 'DHCP Server ประจำวง LAN (บริการ DHCP ถูกปิดอยู่หลังอัปเดตระบบ)',
        dhcpConfig: {
          enabled: false,
          poolStart: '192.168.70.50',
          poolEnd: '192.168.70.100',
          subnetMask: '255.255.255.0',
          gateway: '192.168.70.1',
          dnsServer: '10.0.7.10',
        },
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:07:03:01',
            ip: '192.168.70.2',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 440,
        y: 135,
        notes: 'Gateway ของวง 192.168.70.0/24 และ 10.0.7.0/24',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:07:02:00',
            ip: '192.168.70.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:07:02:01',
            ip: '10.0.7.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 680,
        y: 135,
        gateway: '10.0.7.1',
        dnsServer: '10.0.7.10',
        notes: 'Mail & Internal DNS Server (mail.corp.local)',
        dnsRecords: [{ hostname: 'mail.corp.local', ip: '10.0.7.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:07:04:01',
            ip: '10.0.7.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'dhcp-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's7-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.70.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.70.1',
      expectSuccess: true,
    },
    {
      id: 's7-ping-srv',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.7.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.7.10',
      expectSuccess: true,
    },
    {
      id: 's7-ping-mail',
      description: 'PC-1 สามารถเข้าถึง mail.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'mail.corp.local',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const dhcp = next.devices.find((d) => d.id === 'dhcp-1');
    if (dhcp?.dhcpConfig) {
      dhcp.dhcpConfig.enabled = true;
    }
    return simulateDhcpRenew(next, 'pc-1').topology;
  },
};

const scenario8StaleDns: Scenario = {
  id: 'scenario-8-stale-dns',
  number: 8,
  title: 'DNS Record ชี้ IP เก่า (Stale DNS A-Record)',
  category: 'dns',
  difficulty: 'Intermediate',
  ticket:
    'ฝ่ายขายแจ้งว่าหลังทีมระบบย้ายเซิร์ฟเวอร์ CRM-1 จาก IP เก่า (10.0.8.99) ไปยัง IP ใหม่ (10.0.8.20) เครื่อง PC-1 ไม่สามารถเข้าใช้งาน `crm.corp.local` ได้ แต่เมื่อลองเข้าผ่าน IP `10.0.8.20` โดยตรงกลับใช้งานได้ปกติ',
  goal: 'อัปเดต DNS A-Record ของ `crm.corp.local` บน DNS-1 ให้ชี้ไปยัง IP ใหม่ (`10.0.8.20`) เพื่อให้แปลงชื่อ, ping และส่งทราฟฟิก HTTP ไปยัง `crm.corp.local` ได้สำเร็จ',
  hints: [
    'รันคำสั่ง `nslookup crm.corp.local` บน PC-1 เพื่อดูว่า DNS แปลงชื่อไปเป็น IP ใด แล้วเปรียบเทียบกับ IP จริงของเครื่อง CRM-1',
    'DNS-1 ยังเก็บเรคคอร์ดเก่าเป็น `10.0.8.99` ขณะที่ CRM-1 ย้ายไปใช้ `10.0.8.20` แล้ว (ลอง `ping 10.0.8.20` จะตอบกลับปกติ)',
    'คลิกที่ `DNS-1` ในแผนผัง แล้วแก้ไข DNS Record ของ `crm.corp.local` จาก `10.0.8.99` เป็น `10.0.8.20` ในแผง Inspector',
  ],
  solutionSummary:
    'อัปเดต A-Record ของ crm.corp.local บน DNS-1 จาก IP เก่า 10.0.8.99 เป็น IP ใหม่ 10.0.8.20 ของเซิร์ฟเวอร์ CRM-1',
  en: {
    title: 'Stale DNS A-Record',
    ticket:
      'Sales reports that after migrating CRM-1 from its old IP (10.0.8.99) to its new IP (10.0.8.20), PC-1 cannot open `crm.corp.local`, though accessing `10.0.8.20` directly works fine.',
    goal: 'Update the `crm.corp.local` A-record on DNS-1 to point to the new IP (`10.0.8.20`) so DNS lookup, ping, and HTTP all succeed.',
    hints: [
      'Run `nslookup crm.corp.local` on PC-1 and compare the returned IP against CRM-1\'s actual IP address.',
      'DNS-1 still holds the old record `10.0.8.99` while CRM-1 moved to `10.0.8.20` (`ping 10.0.8.20` replies normally).',
      'Click `DNS-1` on the map and update the DNS record for `crm.corp.local` from `10.0.8.99` to `10.0.8.20`.',
    ],
    solutionSummary:
      'Update the crm.corp.local A-record on DNS-1 from old IP 10.0.8.99 to CRM-1\'s new IP 10.0.8.20.',
    checkDescriptions: {
      's8-dns-crm': 'Resolve crm.corp.local to 10.0.8.20',
      's8-ping-crm': 'PC-1 can ping crm.corp.local',
      's8-http-crm': 'PC-1 can send HTTP traffic to crm.corp.local',
    },
    deviceNotes: {
      'pc-1': 'Sales PC (DNS Server already points correctly to DNS-1)',
      'sw-1': 'Sales Access Switch',
      'rtr-1': 'Router linking LAN (192.168.80.0/24) and Server Zone (10.0.8.0/24)',
      'sw-2': 'Server Zone Switch (10.0.8.0/24)',
      'dns-1': 'Internal DNS Server (crm.corp.local record still points to old IP)',
      'crm-1': 'CRM Application Server (migrated from 10.0.8.99 to 10.0.8.20)',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 90,
        y: 200,
        gateway: '192.168.80.1',
        dnsServer: '10.0.8.53',
        dhcpEnabled: true,
        notes: 'เครื่องฝ่ายขาย (DNS ชี้ไปยัง DNS-1 ถูกต้องแล้ว)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:08:00:01',
            ip: '192.168.80.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 225,
        y: 200,
        notes: 'Access Switch ฝ่ายขาย',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:08:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:08:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 375,
        y: 200,
        notes: 'Router เชื่อม LAN (192.168.80.0/24) กับ Server Zone (10.0.8.0/24)',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:08:02:00',
            ip: '192.168.80.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:08:02:01',
            ip: '10.0.8.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-2',
        name: 'SW-2',
        type: 'switch',
        x: 525,
        y: 200,
        notes: 'Server Zone Switch (10.0.8.0/24)',
        interfaces: [
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:08:03:24',
            adminUp: true,
          },
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:08:03:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:08:03:02',
            adminUp: true,
          },
        ],
      },
      {
        id: 'dns-1',
        name: 'DNS-1',
        type: 'server',
        x: 690,
        y: 115,
        gateway: '10.0.8.1',
        dnsServer: '10.0.8.53',
        notes: 'Internal DNS Server (เรคคอร์ด crm.corp.local ยังชี้ IP เก่าหลังย้ายเซิร์ฟเวอร์)',
        dnsRecords: [{ hostname: 'crm.corp.local', ip: '10.0.8.99' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:08:04:01',
            ip: '10.0.8.53',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'crm-1',
        name: 'CRM-1',
        type: 'server',
        x: 690,
        y: 285,
        gateway: '10.0.8.1',
        dnsServer: '10.0.8.53',
        notes: 'CRM Application Server (ย้าย IP จาก 10.0.8.99 มาเป็น 10.0.8.20 แล้ว)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:08:05:01',
            ip: '10.0.8.20',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/24',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/1',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-5',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'crm-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's8-dns-crm',
      description: 'แปลงชื่อ crm.corp.local เป็น 10.0.8.20 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'crm.corp.local',
      expectedIp: '10.0.8.20',
    },
    {
      id: 's8-ping-crm',
      description: 'PC-1 สามารถ ping ไปยัง crm.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'crm.corp.local',
      expectSuccess: true,
    },
    {
      id: 's8-http-crm',
      description: 'PC-1 สามารถส่งทราฟฟิก HTTP ไปยัง crm.corp.local ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: 'crm.corp.local',
      protocol: 'http',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const dns = next.devices.find((d) => d.id === 'dns-1');
    const record = dns?.dnsRecords?.find(
      (r) => r.hostname.toLowerCase() === 'crm.corp.local'
    );
    if (record) {
      record.ip = '10.0.8.20';
    }
    return next;
  },
};

const scenario9VlanMismatch: Scenario = {
  id: 'scenario-9-vlan-mismatch',
  number: 9,
  title: 'VLAN ผิดบนพอร์ต Switch (Switch Port VLAN Mismatch)',
  category: 'vlan',
  difficulty: 'Intermediate',
  ticket:
    'หลังช่างเปลี่ยนพอร์ตสาย LAN ให้เครื่อง PC-1 ผู้ใช้แจ้งว่าค่า IP, Subnet Mask และ Gateway ตั้งตรงกับเครื่องข้างๆ (PC-2) ทุกอย่างและลิงก์ขึ้นสีเขียวปกติ แต่ไม่สามารถติดต่อ PC-2 (192.168.90.11), Gateway (192.168.90.1) หรือ SRV-1 (10.0.9.10) ได้เลย',
  goal: 'แก้ไขหมายเลข VLAN ของพอร์ต fa0/1 บน SW-1 ให้ตรงกับวงผู้ใช้งาน (VLAN 10) เพื่อให้ PC-1 เชื่อมต่อ PC-2 (192.168.90.11), RTR-1 (192.168.90.1) และ SRV-1 (10.0.9.10) ได้สำเร็จ',
  hints: [
    'รัน `ipconfig` และ `arp -a` บน PC-1 จะเห็นว่าลิงก์ปกติและค่า IP ถูกต้อง แต่ไม่พบ ARP ของเครื่องอื่นในวงเดียวกันเลย',
    'เมื่อค่า L3 ถูกต้องและลิงก์ Up แต่สื่อสารระดับ L2 ไม่ได้ ให้คลิกตรวจสอบพอร์ตของสวิตช์ `SW-1` เพื่อดูหมายเลข VLAN ของแต่ละพอร์ต',
    'พอร์ต `fa0/1` (ต่อกับ PC-1) ถูกตั้งเป็น VLAN 20 ขณะที่ `fa0/2` (PC-2) และ `fa0/24` (RTR-1) อยู่ใน VLAN 10 ให้เปลี่ยน VLAN ID ของ `fa0/1` เป็น `10`',
  ],
  solutionSummary:
    'เปลี่ยน Switch Port VLAN ของพอร์ต fa0/1 บน SW-1 จาก VLAN 20 เป็น VLAN 10 ให้ตรงกับ PC-2 (fa0/2) และ Uplink ไป RTR-1 (fa0/24)',
  en: {
    title: 'Switch Port VLAN Mismatch',
    ticket:
      'After a technician patched PC-1 into another port, its IP, subnet mask, and gateway match PC-2 and the link light is green — yet PC-1 cannot reach PC-2 (192.168.90.11), Gateway (192.168.90.1), or SRV-1 (10.0.9.10).',
    goal: 'Fix the VLAN assignment of port fa0/1 on SW-1 to match the user VLAN (VLAN 10) so PC-1 can reach PC-2 (192.168.90.11), RTR-1 (192.168.90.1), and SRV-1 (10.0.9.10).',
    hints: [
      'Run `ipconfig` and `arp -a` on PC-1 — the link is up and L3 settings are valid, yet no ARP entries appear for other hosts.',
      'When L1 and L3 are healthy but L2 communication fails, inspect the port VLAN assignments on switch `SW-1`.',
      'Port `fa0/1` (PC-1) is on VLAN 20 while `fa0/2` (PC-2) and `fa0/24` (RTR-1) are on VLAN 10. Change `fa0/1` VLAN ID to `10`.',
    ],
    solutionSummary:
      'Change switch port VLAN of fa0/1 on SW-1 from VLAN 20 to VLAN 10 to match PC-2 (fa0/2) and uplink to RTR-1 (fa0/24).',
    checkDescriptions: {
      's9-ping-pc2': 'PC-1 can ping PC-2 (192.168.90.11) on VLAN 10',
      's9-ping-gw': 'PC-1 can ping Default Gateway (192.168.90.1)',
      's9-ping-srv': 'PC-1 can ping SRV-1 (10.0.9.10)',
    },
    deviceNotes: {
      'pc-1': 'Connected to SW-1 port fa0/1 (L3 config is completely valid)',
      'pc-2': 'Coworker PC on the same LAN (connected to fa0/2, working)',
      'sw-1': 'Managed Switch (standard user VLAN is VLAN 10)',
      'rtr-1': 'Router linking VLAN 10 (192.168.90.0/24) and Server (10.0.9.0/24)',
      'srv-1': 'Department Server (10.0.9.10)',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 110,
        y: 120,
        gateway: '192.168.90.1',
        dnsServer: '10.0.9.10',
        dhcpEnabled: false,
        notes: 'ต่อเข้าพอร์ต fa0/1 ของ SW-1 (ค่า L3 ถูกต้องทั้งหมด)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:09:00:01',
            ip: '192.168.90.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'pc-2',
        name: 'PC-2',
        type: 'pc',
        x: 110,
        y: 280,
        gateway: '192.168.90.1',
        dnsServer: '10.0.9.10',
        dhcpEnabled: false,
        notes: 'เครื่องเพื่อนร่วมงานในวงเดียวกัน (ต่อ fa0/2 ใช้งานได้ปกติ)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:09:00:02',
            ip: '192.168.90.11',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 300,
        y: 200,
        notes: 'Managed Switch (วงผู้ใช้มาตรฐานคือ VLAN 10)',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:09:01:01',
            adminUp: true,
            vlan: 20,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:09:01:02',
            adminUp: true,
            vlan: 10,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:09:01:24',
            adminUp: true,
            vlan: 10,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 500,
        y: 200,
        notes: 'Router เชื่อม VLAN 10 (192.168.90.0/24) กับ Server (10.0.9.0/24)',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:09:02:00',
            ip: '192.168.90.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:09:02:01',
            ip: '10.0.9.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 690,
        y: 200,
        gateway: '10.0.9.1',
        dnsServer: '10.0.9.10',
        notes: 'Department Server (10.0.9.10)',
        dnsRecords: [{ hostname: 'dept.corp.local', ip: '10.0.9.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:09:03:01',
            ip: '10.0.9.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'link-1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'link-2',
        fromDeviceId: 'pc-2',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/2',
        up: true,
      },
      {
        id: 'link-3',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/24',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'gi0/0',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's9-ping-pc2',
      description: 'PC-1 สามารถ ping ไปยัง PC-2 (192.168.90.11) ใน VLAN 10 ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.90.11',
      expectSuccess: true,
    },
    {
      id: 's9-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.90.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.90.1',
      expectSuccess: true,
    },
    {
      id: 's9-ping-srv',
      description: 'PC-1 สามารถ ping ไปยัง SRV-1 (10.0.9.10) ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.9.10',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const sw = next.devices.find((d) => d.id === 'sw-1');
    const port = sw?.interfaces.find((i) => i.id === 'fa0/1');
    if (port) {
      port.vlan = 10;
    }
    return next;
  },
};

export const SCENARIOS: Scenario[] = [
  scenario1LinkDown,
  scenario2SubnetMask,
  scenario3DefaultGateway,
  scenario4WrongDns,
  scenario5IpConflict,
  scenario6Firewall,
  scenario7DhcpApipa,
  scenario8StaleDns,
  scenario9VlanMismatch,
  ...EXTRA_SCENARIOS,
];

export function getScenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find((scenario) => scenario.id === id);
}

import type { NetworkTopology, Scenario } from '../types';
import { cloneTopology, simulateDhcpRenew } from '../sim';

const scenario10WrongDhcpOptions: Scenario = {
  id: 'scenario-10-wrong-dhcp-options',
  number: 10,
  title: 'ค่า DHCP Options ผิด (Wrong DHCP Gateway / DNS)',
  category: 'dhcp-apipa',
  difficulty: 'Beginner',
  ticket:
    'ผู้ใช้เครื่อง PC-1 แจ้งว่าเครื่องได้รับ IP ในวง 192.168.100.0/24 จาก DHCP ปกติ แต่เข้าเว็บภายใน `intranet.corp.local` หรือเซิร์ฟเวอร์ SRV-1 (10.0.10.10) ไม่ได้เลย แม้จะลองแก้ IP/Gateway บน PC-1 เองแล้ว พอรีสตาร์ตหรือรัน `ipconfig /renew` ก็กลับมาพังอีก',
  goal: 'แก้ไขค่า Default Gateway และ DNS Server ใน DHCP Scope ของเซิร์ฟเวอร์ DHCP-1 ให้ถูกต้อง แล้วต่ออายุ IP (`ipconfig /renew`) บน PC-1 เพื่อให้เชื่อมต่อ SRV-1 และ `intranet.corp.local` ได้อย่างถาวร',
  hints: [
    'รัน `ipconfig /all` บน PC-1 เพื่อตรวจสอบค่า Default Gateway และ DNS Server ที่ได้รับมาจาก DHCP เทียบกับ IP จริงของ RTR-1 และ SRV-1',
    'หากแก้ที่เครื่อง PC-1 อย่างเดียว เมื่อรัน `ipconfig /renew` ระบบจะแจกค่าผิดชุดเดิมกลับมา ให้คลิกตรวจสอบ `DHCP-1` ในแผนผัง',
    'แก้ไข `dhcpConfig` บน `DHCP-1` เป็น Gateway `192.168.100.1` และ DNS `10.0.10.10` จากนั้นรัน `ipconfig /renew` บน PC-1',
  ],
  solutionSummary:
    'แก้ DHCP Options บน DHCP-1 (Gateway: 192.168.100.1, DNS: 10.0.10.10) แล้วต่ออายุ IP บน PC-1 ด้วย ipconfig /renew',
  en: {
    title: 'Wrong DHCP Options (Gateway / DNS)',
    ticket:
      'A user on PC-1 reports receiving a normal 192.168.100.0/24 lease from DHCP, yet cannot reach `intranet.corp.local` or SRV-1 (10.0.10.10). Even after manually fixing the PC settings, everything breaks again after a reboot or `ipconfig /renew`.',
    goal: 'Fix the Default Gateway and DNS Server options in the DHCP scope on DHCP-1, then renew the lease (`ipconfig /renew`) on PC-1 so connectivity to SRV-1 and `intranet.corp.local` persists.',
    hints: [
      'Run `ipconfig /all` on PC-1 and compare the leased Default Gateway and DNS Server against the real IPs of RTR-1 and SRV-1.',
      'Fixing PC-1 alone will be overwritten on the next `ipconfig /renew`. Inspect `DHCP-1` on the topology map.',
      'Update `dhcpConfig` on `DHCP-1` to Gateway `192.168.100.1` and DNS `10.0.10.10`, then run `ipconfig /renew` on PC-1.',
    ],
    solutionSummary:
      'Fix DHCP Options on DHCP-1 (Gateway: 192.168.100.1, DNS: 10.0.10.10) and renew PC-1 via ipconfig /renew.',
    checkDescriptions: {
      's10-ping-gw': 'PC-1 can ping Default Gateway (192.168.100.1)',
      's10-ping-srv': 'PC-1 can ping SRV-1 (10.0.10.10)',
      's10-dns-intranet': 'Resolve intranet.corp.local to 10.0.10.10',
      's10-ping-intranet': 'PC-1 can ping intranet.corp.local',
    },
    deviceNotes: {
      'pc-1': 'DHCP client (receives wrong Gateway and DNS from DHCP-1)',
      'sw-1': 'Access Switch for 192.168.100.0/24',
      'dhcp-1': 'DHCP Server (scope options hand out wrong Gateway/DNS)',
      'rtr-1': 'Default Gateway for 192.168.100.0/24 (192.168.100.1) and 10.0.10.0/24',
      'srv-1': 'Intranet & DNS Server (10.0.10.10)',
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
        gateway: '192.168.100.254',
        dnsServer: '10.0.10.99',
        dhcpEnabled: true,
        notes: 'เครื่องผู้ใช้รับ IP แบบ DHCP (ได้รับ Gateway และ DNS ผิดจาก DHCP-1)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:10:00:01',
            ip: '192.168.100.50',
            subnetMask: '255.255.255.0',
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
        notes: 'Access Switch วง 192.168.100.0/24',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:10:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:10:01:02',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:10:01:24',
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
        gateway: '192.168.100.1',
        dnsServer: '10.0.10.10',
        notes: 'DHCP Server (ตั้งค่า Gateway และ DNS ที่แจกให้ client ผิด)',
        dhcpConfig: {
          enabled: true,
          poolStart: '192.168.100.50',
          poolEnd: '192.168.100.100',
          subnetMask: '255.255.255.0',
          gateway: '192.168.100.254',
          dnsServer: '10.0.10.99',
        },
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:10:03:01',
            ip: '192.168.100.2',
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
        notes: 'Gateway ของวง 192.168.100.0/24 (192.168.100.1) และ 10.0.10.0/24',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:10:02:00',
            ip: '192.168.100.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:10:02:01',
            ip: '10.0.10.1',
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
        gateway: '10.0.10.1',
        dnsServer: '10.0.10.10',
        notes: 'Intranet & DNS Server (10.0.10.10)',
        dnsRecords: [{ hostname: 'intranet.corp.local', ip: '10.0.10.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:10:04:01',
            ip: '10.0.10.10',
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
      id: 's10-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.100.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.100.1',
      expectSuccess: true,
    },
    {
      id: 's10-ping-srv',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.10.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.10.10',
      expectSuccess: true,
    },
    {
      id: 's10-dns-intranet',
      description: 'แปลงชื่อ intranet.corp.local เป็น 10.0.10.10 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'intranet.corp.local',
      expectedIp: '10.0.10.10',
    },
    {
      id: 's10-ping-intranet',
      description: 'PC-1 สามารถ ping intranet.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'intranet.corp.local',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const dhcp = next.devices.find((d) => d.id === 'dhcp-1');
    if (dhcp?.dhcpConfig) {
      dhcp.dhcpConfig.gateway = '192.168.100.1';
      dhcp.dhcpConfig.dnsServer = '10.0.10.10';
    }
    return simulateDhcpRenew(next, 'pc-1').topology;
  },
};

const scenario11ReturnPath: Scenario = {
  id: 'scenario-11-return-path',
  number: 11,
  title: 'เส้นทางขากลับขาดหาย (Server Return-Path Failure)',
  category: 'default-gateway',
  difficulty: 'Intermediate',
  ticket:
    'ฝ่ายการเงินแจ้งว่าเครื่อง PC-1 เข้าใช้งานเซิร์ฟเวอร์สำรอง SRV-2 (10.0.11.20) ได้ปกติ แต่ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ระบบวางบิล SRV-1 (10.0.11.10) ได้เลย ทั้งที่ตรวจสอบฝั่ง PC-1 และ Router แล้วค่าถูกต้องทั้งหมด',
  goal: 'แก้ไขค่า Default Gateway ของเซิร์ฟเวอร์ SRV-1 ให้ชี้ไปยัง Router (10.0.11.1) เพื่อให้แพ็กเก็ตตอบกลับเดินทางกลับมาถึง PC-1 ได้สำเร็จ',
  hints: [
    'ลองเปรียบเทียบ `ping 10.0.11.20` (สำเร็จ) กับ `ping 10.0.11.10` (ล้มเหลว) บน PC-1 และสังเกตข้อความผิดพลาด',
    'ข้อความ `Return path failed` แปลว่าแพ็กเก็ตขาไปเดินทางถึง SRV-1 แล้ว แต่ SRV-1 ส่งแพ็กเก็ตตอบกลับไม่ได้ ให้ตรวจสอบค่า Default Gateway ของ SRV-1 เทียบกับ SRV-2',
    'คลิกที่ `SRV-1` แล้วเปลี่ยน Default Gateway จาก `10.0.11.254` เป็น `10.0.11.1`',
  ],
  solutionSummary:
    'แก้ไข Default Gateway ของ SRV-1 จาก 10.0.11.254 เป็น 10.0.11.1 เพื่อให้สามารถส่งทราฟฟิกตอบกลับไปยังวง 192.168.110.0/24 ได้',
  en: {
    title: 'Server Return-Path Failure',
    ticket:
      'Finance reports that PC-1 can reach backup server SRV-2 (10.0.11.20) normally, but cannot connect to billing server SRV-1 (10.0.11.10) at all. PC-1 and the router have already been verified as correct.',
    goal: 'Fix the Default Gateway on SRV-1 so it points to the router (10.0.11.1) and reply packets can travel back to PC-1.',
    hints: [
      'Compare `ping 10.0.11.20` (succeeds) against `ping 10.0.11.10` (fails) from PC-1 and read the error message carefully.',
      '`Return path failed` means traffic reaches SRV-1, but SRV-1 cannot send replies back. Compare SRV-1\'s Default Gateway with SRV-2\'s.',
      'Select `SRV-1` and change its Default Gateway from `10.0.11.254` to `10.0.11.1`.',
    ],
    solutionSummary:
      'Change SRV-1 Default Gateway from 10.0.11.254 to 10.0.11.1 so replies route back to 192.168.110.0/24.',
    checkDescriptions: {
      's11-ping-gw': 'PC-1 can ping Default Gateway (192.168.110.1)',
      's11-ping-srv1': 'PC-1 can ping SRV-1 (10.0.11.10)',
      's11-http-srv1': 'PC-1 can send HTTP traffic to SRV-1 (10.0.11.10)',
    },
    deviceNotes: {
      'pc-1': 'Finance PC (L3 config is completely correct)',
      'sw-1': 'Access Switch for 192.168.110.0/24',
      'rtr-1': 'Router connecting 192.168.110.0/24 and 10.0.11.0/24',
      'sw-2': 'Server Zone Switch (10.0.11.0/24)',
      'srv-2': 'Backup Server (gateway configured correctly)',
      'srv-1': 'Billing Server (wrong Default Gateway causes return-path failure)',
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
        gateway: '192.168.110.1',
        dnsServer: '10.0.11.20',
        dhcpEnabled: false,
        notes: 'เครื่องฝ่ายการเงิน (ค่า IP/Mask/Gateway ถูกต้องทั้งหมด)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:11:00:01',
            ip: '192.168.110.10',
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
        notes: 'Access Switch วง 192.168.110.0/24',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:11:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:11:01:24',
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
        notes: 'Router เชื่อมวง 192.168.110.0/24 และ 10.0.11.0/24',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:11:02:00',
            ip: '192.168.110.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:11:02:01',
            ip: '10.0.11.1',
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
        notes: 'Server Zone Switch (10.0.11.0/24)',
        interfaces: [
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:11:03:24',
            adminUp: true,
          },
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:11:03:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:11:03:02',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-2',
        name: 'SRV-2',
        type: 'server',
        x: 690,
        y: 115,
        gateway: '10.0.11.1',
        dnsServer: '10.0.11.20',
        notes: 'Backup Server (ตั้งค่า Gateway ถูกต้องปกติ)',
        dnsRecords: [{ hostname: 'backup.corp.local', ip: '10.0.11.20' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:11:04:01',
            ip: '10.0.11.20',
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
        gateway: '10.0.11.254',
        dnsServer: '10.0.11.20',
        notes: 'Billing Server (ตั้ง Default Gateway ผิด ทำให้ส่งแพ็กเก็ตตอบกลับไม่ได้)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:11:05:01',
            ip: '10.0.11.10',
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
        toDeviceId: 'srv-2',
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
      id: 's11-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.110.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.110.1',
      expectSuccess: true,
    },
    {
      id: 's11-ping-srv1',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.11.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.11.10',
      expectSuccess: true,
    },
    {
      id: 's11-http-srv1',
      description: 'PC-1 สามารถส่งทราฟฟิก HTTP ไปยัง SRV-1 (10.0.11.10) ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: '10.0.11.10',
      protocol: 'http',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const srv = next.devices.find((d) => d.id === 'srv-1');
    if (srv) {
      srv.gateway = '10.0.11.1';
    }
    return next;
  },
};

const scenario12FirewallProtocol: Scenario = {
  id: 'scenario-12-firewall-protocol',
  number: 12,
  title: 'Firewall บล็อกเฉพาะ HTTP (Protocol-Specific ACL & Least Privilege)',
  category: 'firewall',
  difficulty: 'Intermediate',
  ticket:
    'ผู้ใช้ PC-1 แจ้งว่าเปิดเว็บ `portal.corp.local` ไม่ได้เลย แต่ช่างรอบก่อนลอง `ping portal.corp.local` แล้วตอบกลับปกติจึงคิดว่าเป็นปัญหาที่เบราว์เซอร์ ช่วยตรวจสอบด้วย `curl` และแก้ไขเฉพาะกฎที่ผิด โดยยังคงบล็อกวง Guest (172.16.120.0/24) ไม่ให้เข้าถึง Server Zone ตามหลัก Least Privilege',
  goal: 'ทำให้ PC-1 สามารถเปิดใช้งาน HTTP บน `portal.corp.local` (10.0.12.80) ได้สำเร็จ โดยต้องไม่เปิดสิทธิ์ให้ GUEST-1 (172.16.120.10) เข้าถึง WEB-1 ได้',
  hints: [
    'ลองรัน `ping portal.corp.local` (จะสำเร็จ!) จากนั้นรัน `curl http://portal.corp.local` เพื่อยืนยันอาการจริงในระดับ HTTP',
    'ข้อความ error จะชี้ว่า FW-1 บล็อกเฉพาะทราฟฟิก HTTP ให้คลิกที่ FW-1 เพื่อตรวจดูกฎเรียงจากบนลงล่าง',
    'ปิดการใช้งาน (Disable) กฎ `fw12-r3` (DENY HTTP 192.168.120.0/24 -> 10.0.12.80) โดยอย่าแตะต้องกฎ `fw12-r5` หรือ Default Deny ที่กันวง Guest',
  ],
  solutionSummary:
    'ปิดการใช้งานกฎ fw12-r3 (DENY HTTP จาก LAN ไป WEB-1) บน FW-1 เพื่อให้ผ่านกฎ fw12-r4 (ALLOW HTTP) โดยคงกฎบล็อกวง Guest (fw12-r5) ไว้ตามหลัก Least Privilege',
  en: {
    title: 'Protocol-Specific Firewall Block (Least Privilege)',
    ticket:
      'PC-1 cannot open `portal.corp.local` in a browser, though an earlier tech ran `ping portal.corp.local`, saw replies, and assumed it was a browser issue. Verify with `curl` and fix only the faulty rule while keeping the Guest subnet (172.16.120.0/24) blocked from the Server Zone.',
    goal: 'Allow HTTP traffic from PC-1 to `portal.corp.local` (10.0.12.80) without permitting GUEST-1 (172.16.120.10) to access WEB-1.',
    hints: [
      'Run `ping portal.corp.local` (it succeeds!), then run `curl http://portal.corp.local` to confirm the actual HTTP failure.',
      'The error shows FW-1 is blocking HTTP specifically. Click FW-1 and review the top-down firewall rules.',
      'Disable rule `fw12-r3` (DENY HTTP 192.168.120.0/24 -> 10.0.12.80), while keeping rule `fw12-r5` and Default Deny protecting the Server Zone from Guest traffic.',
    ],
    solutionSummary:
      'Disable rule fw12-r3 (DENY HTTP from LAN to WEB-1) on FW-1 so HTTP matches fw12-r4 (ALLOW HTTP) while keeping Guest block rule fw12-r5 intact.',
    checkDescriptions: {
      's12-dns-portal': 'Resolve portal.corp.local to 10.0.12.80',
      's12-ping-portal': 'PC-1 can still ping portal.corp.local',
      's12-http-portal': 'PC-1 can send HTTP traffic to portal.corp.local',
      's12-guest-http-blocked': 'GUEST-1 MUST remain blocked from HTTP to WEB-1 (10.0.12.80)',
      's12-guest-ping-blocked': 'GUEST-1 MUST remain blocked from pinging WEB-1 (10.0.12.80)',
    },
    deviceNotes: {
      'pc-1': 'Employee PC (192.168.120.0/24) — needs DNS, ICMP, and HTTP to portal.corp.local',
      'guest-1': 'Guest Wi-Fi PC (172.16.120.0/24) — MUST NOT reach Server Zone',
      'sw-1': 'Employee LAN Switch',
      'fw-1': 'Security Firewall enforcing protocol ACLs and Guest isolation',
      'sw-2': 'Server Zone Switch (10.0.12.0/24)',
      'dns-1': 'Internal DNS Server (10.0.12.53)',
      'web-1': 'Company Portal Web Server (portal.corp.local)',
    },
    firewallRuleDescriptions: {
      'fw12-r1': 'Allow employee DNS queries to DNS-1',
      'fw12-r2': 'Allow employee ICMP echo to WEB-1',
      'fw12-r3': 'Misconfigured block on employee HTTP to WEB-1',
      'fw12-r4': 'Allow employee HTTP traffic to WEB-1',
      'fw12-r5': 'Block Guest subnet from reaching Server Zone',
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
        y: 120,
        gateway: '192.168.120.1',
        dnsServer: '10.0.12.53',
        dhcpEnabled: true,
        notes: 'เครื่องพนักงาน (192.168.120.0/24) ต้องใช้ DNS, ICMP และ HTTP ไปยัง portal.corp.local ได้',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:12:00:01',
            ip: '192.168.120.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'guest-1',
        name: 'GUEST-1',
        type: 'pc',
        x: 90,
        y: 280,
        gateway: '172.16.120.1',
        dnsServer: '10.0.12.53',
        dhcpEnabled: true,
        notes: 'เครื่องผู้มาติดต่อ (172.16.120.0/24) ห้ามเข้าถึง Server Zone',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:12:00:02',
            ip: '172.16.120.10',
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
        y: 120,
        notes: 'Employee LAN Switch',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:12:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:12:01:24',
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
        notes: 'Firewall ควบคุมสิทธิ์ตาม Protocol และแยกวง Guest ออกจาก Server Zone',
        firewallRules: [
          {
            id: 'fw12-r1',
            enabled: true,
            action: 'allow',
            protocol: 'dns',
            source: '192.168.120.0/24',
            destination: '10.0.12.53',
            description: 'Allow employee DNS queries to DNS-1',
          },
          {
            id: 'fw12-r2',
            enabled: true,
            action: 'allow',
            protocol: 'icmp',
            source: '192.168.120.0/24',
            destination: '10.0.12.80',
            description: 'Allow employee ICMP echo to WEB-1',
          },
          {
            id: 'fw12-r3',
            enabled: true,
            action: 'deny',
            protocol: 'http',
            source: '192.168.120.0/24',
            destination: '10.0.12.80',
            description: 'Misconfigured block on employee HTTP to WEB-1',
          },
          {
            id: 'fw12-r4',
            enabled: true,
            action: 'allow',
            protocol: 'http',
            source: '192.168.120.0/24',
            destination: '10.0.12.80',
            description: 'Allow employee HTTP traffic to WEB-1',
          },
          {
            id: 'fw12-r5',
            enabled: true,
            action: 'deny',
            protocol: 'any',
            source: '172.16.120.0/24',
            destination: '10.0.12.0/24',
            description: 'Block Guest subnet from reaching Server Zone',
          },
        ],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:12:02:00',
            ip: '192.168.120.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'eth1',
            name: 'eth1',
            mac: '00:1A:2B:12:02:01',
            ip: '10.0.12.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'eth2',
            name: 'eth2',
            mac: '00:1A:2B:12:02:02',
            ip: '172.16.120.1',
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
        notes: 'Server Zone Switch (10.0.12.0/24)',
        interfaces: [
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:12:03:24',
            adminUp: true,
          },
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:12:03:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:12:03:02',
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
        gateway: '10.0.12.1',
        dnsServer: '10.0.12.53',
        notes: 'Internal DNS Server (10.0.12.53)',
        dnsRecords: [{ hostname: 'portal.corp.local', ip: '10.0.12.80' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:12:04:01',
            ip: '10.0.12.53',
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
        gateway: '10.0.12.1',
        dnsServer: '10.0.12.53',
        notes: 'Company Portal Web Server (portal.corp.local)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:12:05:01',
            ip: '10.0.12.80',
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
        fromDeviceId: 'guest-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'fw-1',
        toInterfaceId: 'eth2',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'fw-1',
        fromInterfaceId: 'eth1',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/24',
        up: true,
      },
      {
        id: 'link-5',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/1',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-6',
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
      id: 's12-dns-portal',
      description: 'แปลงชื่อ portal.corp.local เป็น 10.0.12.80 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'portal.corp.local',
      expectedIp: '10.0.12.80',
    },
    {
      id: 's12-ping-portal',
      description: 'PC-1 ยังสามารถ ping ไปยัง portal.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'portal.corp.local',
      expectSuccess: true,
    },
    {
      id: 's12-http-portal',
      description: 'PC-1 สามารถส่งทราฟฟิก HTTP ไปยัง portal.corp.local ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: 'portal.corp.local',
      protocol: 'http',
      expectSuccess: true,
    },
    {
      id: 's12-guest-http-blocked',
      description: 'GUEST-1 ต้องยังถูกบล็อกไม่ให้ส่ง HTTP ไปยัง WEB-1 (10.0.12.80)',
      type: 'traffic',
      fromDeviceId: 'guest-1',
      target: '10.0.12.80',
      protocol: 'http',
      expectSuccess: false,
    },
    {
      id: 's12-guest-ping-blocked',
      description: 'GUEST-1 ต้องยังถูกบล็อกไม่ให้ ping ไปยัง WEB-1 (10.0.12.80)',
      type: 'ping',
      fromDeviceId: 'guest-1',
      target: '10.0.12.80',
      expectSuccess: false,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const fw = next.devices.find((d) => d.id === 'fw-1');
    const denyHttp = fw?.firewallRules?.find((r) => r.id === 'fw12-r3');
    if (denyHttp) {
      denyHttp.enabled = false;
    }
    return next;
  },
};

const scenario13VlanIsolation: Scenario = {
  id: 'scenario-13-vlan-isolation',
  number: 13,
  title: 'การแยกวง VLAN (VLAN Isolation & Finance Server)',
  category: 'vlan',
  difficulty: 'Intermediate',
  ticket:
    'เจ้าหน้าที่ฝ่ายการเงิน (PC-1) แจ้งว่าหลังมีการปรับสายบนสวิตช์ SW-1 เครื่อง PC-1 ไม่สามารถเข้าถึงเซิร์ฟเวอร์การเงิน FIN-1 (10.0.13.10) ได้เลย โปรดแก้ไขให้ PC-1 ใช้งานได้ โดยต้องไม่ให้เครื่องผู้มาติดต่อ (GUEST-1) ข้ามมาเข้าถึง FIN-1 ได้',
  goal: 'ย้ายพอร์ตของ PC-1 บน SW-1 ไปยัง VLAN ขององค์กร (VLAN 10) เพื่อให้ PC-1 เข้าถึง FIN-1 ได้ ขณะที่ GUEST-1 (VLAN 99) ต้องยังคงถูกแยกออกจากเครือข่ายการเงิน',
  hints: [
    'รัน `ping 192.168.130.1` และ `arp -a` บน PC-1 จะเห็นว่าสื่อสารกับ Gateway ไม่ได้แม้ค่า IP จะถูกต้อง',
    'คลิกที่ `SW-1` เพื่อดู VLAN ของแต่ละพอร์ต: `fa0/1` (PC-1) และ `fa0/2` (GUEST-1) อยู่ใน VLAN 99 ทั้งคู่ ขณะที่ Uplink `fa0/24` อยู่ใน VLAN 10',
    'ระวัง! อย่าเปลี่ยน `fa0/24` เป็น VLAN 99 เพราะจะทำให้ GUEST-1 เข้าถึง FIN-1 ได้ ให้เปลี่ยนเฉพาะ `fa0/1` เป็น VLAN `10`',
  ],
  solutionSummary:
    'ย้ายพอร์ต fa0/1 (PC-1) บน SW-1 จาก VLAN 99 เป็น VLAN 10 โดยคง fa0/2 (GUEST-1) ไว้ใน VLAN 99 และ fa0/24 ไว้ใน VLAN 10 เพื่อรักษาความปลอดภัย',
  en: {
    title: 'VLAN Isolation & Finance Server Access',
    ticket:
      'Finance staff on PC-1 report losing access to finance server FIN-1 (10.0.13.10) after patch panel changes on SW-1. Restore PC-1 access without letting the visitor PC (GUEST-1) reach FIN-1.',
    goal: 'Move PC-1\'s switch port on SW-1 to the corporate VLAN (VLAN 10) so PC-1 reaches FIN-1 while GUEST-1 stays isolated in VLAN 99.',
    hints: [
      'Run `ping 192.168.130.1` and `arp -a` on PC-1 — even with valid IP settings, it cannot reach the gateway.',
      'Click `SW-1` and inspect port VLANs: both `fa0/1` (PC-1) and `fa0/2` (GUEST-1) are on VLAN 99, while uplink `fa0/24` is on VLAN 10.',
      'Careful: do NOT change `fa0/24` to VLAN 99, or GUEST-1 will gain access to FIN-1. Change only `fa0/1` to VLAN `10`.',
    ],
    solutionSummary:
      'Move SW-1 port fa0/1 (PC-1) from VLAN 99 to VLAN 10 while keeping fa0/2 (GUEST-1) in VLAN 99 and uplink fa0/24 in VLAN 10.',
    checkDescriptions: {
      's13-pc1-ping-fin': 'PC-1 can ping FIN-1 (10.0.13.10)',
      's13-pc1-http-fin': 'PC-1 can access HTTP on FIN-1 (10.0.13.10)',
      's13-guest-blocked-gw': 'GUEST-1 MUST remain isolated from Gateway (192.168.130.1)',
      's13-guest-blocked-fin': 'GUEST-1 MUST NOT reach FIN-1 (10.0.13.10)',
    },
    deviceNotes: {
      'pc-1': 'Finance PC (connected to SW-1 fa0/1 — should be in VLAN 10)',
      'guest-1': 'Guest PC (connected to SW-1 fa0/2 — MUST stay isolated in VLAN 99)',
      'sw-1': 'Managed Switch (VLAN 10 = Corporate, VLAN 99 = Guest Isolation)',
      'rtr-1': 'Router connecting Corporate VLAN 10 to Finance Server',
      'fin-1': 'Finance Server (10.0.13.10 — restricted from Guest VLAN)',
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
        gateway: '192.168.130.1',
        dnsServer: '10.0.13.10',
        dhcpEnabled: false,
        notes: 'เครื่องฝ่ายการเงิน (ต่อเข้า fa0/1 ของ SW-1 — ควรอยู่ใน VLAN 10)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:13:00:01',
            ip: '192.168.130.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'guest-1',
        name: 'GUEST-1',
        type: 'pc',
        x: 110,
        y: 280,
        gateway: '192.168.130.1',
        dnsServer: '10.0.13.10',
        dhcpEnabled: false,
        notes: 'เครื่องผู้มาติดต่อ (ต่อเข้า fa0/2 ของ SW-1 — ต้องถูกแยกใน VLAN 99)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:13:00:02',
            ip: '192.168.130.20',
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
        notes: 'Managed Switch (VLAN 10 = องค์กร, VLAN 99 = แยกวง Guest)',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:13:01:01',
            adminUp: true,
            vlan: 99,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:13:01:02',
            adminUp: true,
            vlan: 99,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:13:01:24',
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
        notes: 'Router เชื่อมวง VLAN 10 กับเซิร์ฟเวอร์การเงิน',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:13:02:00',
            ip: '192.168.130.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:13:02:01',
            ip: '10.0.13.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'fin-1',
        name: 'FIN-1',
        type: 'server',
        x: 690,
        y: 200,
        gateway: '10.0.13.1',
        dnsServer: '10.0.13.10',
        notes: 'Finance Server (10.0.13.10 — ห้ามวง Guest เข้าถึง)',
        dnsRecords: [{ hostname: 'finance.corp.local', ip: '10.0.13.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:13:03:01',
            ip: '10.0.13.10',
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
        fromDeviceId: 'guest-1',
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
        toDeviceId: 'fin-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's13-pc1-ping-fin',
      description: 'PC-1 สามารถ ping ไปยัง FIN-1 (10.0.13.10) ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.13.10',
      expectSuccess: true,
    },
    {
      id: 's13-pc1-http-fin',
      description: 'PC-1 สามารถเข้าถึง HTTP ของ FIN-1 (10.0.13.10) ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: '10.0.13.10',
      protocol: 'http',
      expectSuccess: true,
    },
    {
      id: 's13-guest-blocked-gw',
      description: 'GUEST-1 ต้องยังคงถูกแยกจาก Gateway (192.168.130.1)',
      type: 'ping',
      fromDeviceId: 'guest-1',
      target: '192.168.130.1',
      expectSuccess: false,
    },
    {
      id: 's13-guest-blocked-fin',
      description: 'GUEST-1 ต้องไม่สามารถเข้าถึง FIN-1 (10.0.13.10) ได้',
      type: 'ping',
      fromDeviceId: 'guest-1',
      target: '10.0.13.10',
      expectSuccess: false,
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

const scenario14RouterIfDown: Scenario = {
  id: 'scenario-14-router-if-down',
  number: 14,
  title: 'พอร์ต Gateway ของ Router ปิดอยู่ (Router Interface Admin Down)',
  category: 'layer1-link',
  difficulty: 'Beginner',
  ticket:
    'พนักงานทั้งแผนก (PC-1 และ PC-2) แจ้งว่ายังส่งไฟล์แชร์หากันเองในวง LAN ได้ปกติ แต่ไม่สามารถเข้าใช้งานเซิร์ฟเวอร์ SRV-1 (10.0.14.10) หรือ `files.corp.local` ได้เลยตั้งแต่ช่วงบ่าย',
  goal: 'เปิดใช้งานพอร์ต `gi0/0` (LAN Gateway) บน RTR-1 เพื่อให้ทั้ง PC-1 และ PC-2 เชื่อมต่อ Gateway (192.168.140.1), SRV-1 (10.0.14.10) และ `files.corp.local` ได้ตามปกติ',
  hints: [
    'ลองทดสอบ `ping 192.168.140.11` (PC-2 — สำเร็จ) เทียบกับ `ping 192.168.140.1` (Gateway — ล้มเหลว) บน PC-1',
    'เมื่อทุกเครื่องใน LAN คุยกันได้แต่ไปไม่ถึง Default Gateway ให้ตรวจดูเส้นเชื่อม Uplink ระหว่าง SW-1 กับ RTR-1',
    'คลิกที่ `RTR-1` ในแผนผัง แล้วเปิดใช้งานพอร์ต `gi0/0` (Port Up) ในแผง Inspector',
  ],
  solutionSummary:
    'เปิดใช้งานพอร์ต gi0/0 บน RTR-1 (Admin Up) เพื่อฟื้นฟู Default Gateway ให้กับเครื่องทั้งวง 192.168.140.0/24',
  en: {
    title: 'Router LAN Interface Admin Down',
    ticket:
      'The entire department (PC-1 and PC-2) reports they can still share files with each other on the local LAN, but nobody can reach SRV-1 (10.0.14.10) or `files.corp.local` since this afternoon.',
    goal: 'Bring interface `gi0/0` (LAN Gateway) on RTR-1 back up so PC-1 and PC-2 can reach the gateway (192.168.140.1), SRV-1 (10.0.14.10), and `files.corp.local`.',
    hints: [
      'Compare `ping 192.168.140.11` (PC-2 — succeeds) against `ping 192.168.140.1` (Gateway — fails) from PC-1.',
      'When every LAN host can reach each other but nobody can reach the Default Gateway, inspect the uplink between SW-1 and RTR-1.',
      'Select `RTR-1` on the topology map and enable interface `gi0/0` (Port Up) in the Inspector.',
    ],
    solutionSummary:
      'Enable interface gi0/0 on RTR-1 (Admin Up) to restore Default Gateway connectivity for all hosts in 192.168.140.0/24.',
    checkDescriptions: {
      's14-ping-gw': 'PC-1 can ping Default Gateway (192.168.140.1)',
      's14-pc1-srv': 'PC-1 can ping SRV-1 (10.0.14.10)',
      's14-pc2-srv': 'PC-2 can ping SRV-1 (10.0.14.10)',
      's14-pc1-files': 'PC-1 can reach files.corp.local',
    },
    deviceNotes: {
      'pc-1': 'Department PC-1 (192.168.140.10)',
      'pc-2': 'Department PC-2 (192.168.140.11 — local LAN still works)',
      'sw-1': 'Department Access Switch (all ports up)',
      'rtr-1': 'Department Router (LAN interface gi0/0 is administratively down)',
      'srv-1': 'File & DNS Server (files.corp.local)',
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
        gateway: '192.168.140.1',
        dnsServer: '10.0.14.10',
        dhcpEnabled: true,
        notes: 'เครื่องผู้ใช้แผนก (192.168.140.10)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:14:00:01',
            ip: '192.168.140.10',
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
        gateway: '192.168.140.1',
        dnsServer: '10.0.14.10',
        dhcpEnabled: true,
        notes: 'เครื่องเพื่อนร่วมงาน (192.168.140.11 — สื่อสารใน LAN ได้ปกติ)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:14:00:02',
            ip: '192.168.140.11',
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
        notes: 'Access Switch ของแผนก (ทุกพอร์ตทำงานปกติ)',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:14:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:14:01:02',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:14:01:24',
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
        notes: 'Router ประจำแผนก (พอร์ต LAN gi0/0 ถูกปิดอยู่)',
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:14:02:00',
            ip: '192.168.140.1',
            subnetMask: '255.255.255.0',
            adminUp: false,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:14:02:01',
            ip: '10.0.14.1',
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
        gateway: '10.0.14.1',
        dnsServer: '10.0.14.10',
        notes: 'File & DNS Server (files.corp.local)',
        dnsRecords: [{ hostname: 'files.corp.local', ip: '10.0.14.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:14:03:01',
            ip: '10.0.14.10',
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
      id: 's14-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.140.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.140.1',
      expectSuccess: true,
    },
    {
      id: 's14-pc1-srv',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.14.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.14.10',
      expectSuccess: true,
    },
    {
      id: 's14-pc2-srv',
      description: 'PC-2 สามารถ ping เซิร์ฟเวอร์ SRV-1 (10.0.14.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-2',
      target: '10.0.14.10',
      expectSuccess: true,
    },
    {
      id: 's14-pc1-files',
      description: 'PC-1 สามารถเข้าถึง files.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'files.corp.local',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const rtr = next.devices.find((d) => d.id === 'rtr-1');
    const gi0 = rtr?.interfaces.find((i) => i.id === 'gi0/0');
    if (gi0) {
      gi0.adminUp = true;
    }
    return next;
  },
};

const scenario15StaticRouting: Scenario = {
  id: 'scenario-15-static-routing',
  number: 15,
  title: 'Static Route ขาดหายระหว่าง 2 Router (Missing Static Routes)',
  category: 'static-routing',
  difficulty: 'Intermediate',
  ticket:
    'หลังมีการบำรุงรักษาเราเตอร์เชื่อมสำนักงานใหญ่ (RTR-1) กับสาขา (RTR-2) เครื่อง PC-1 ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์สาขา SRV-1 (10.0.15.10 / `branch.corp.local`) ได้เลย ระบบแจ้งว่า Destination host unreachable',
  goal: 'ตรวจสอบและแก้ไขตาราง Routing Table บนทั้ง RTR-1 (เส้นทางขาไป `10.0.15.0/24`) และ RTR-2 (เส้นทางขากลับ `192.168.150.0/24`) เพื่อให้สื่อสารกันได้สองทาง',
  hints: [
    'รัน `ping 10.0.15.10` บน PC-1 และเปลี่ยน Terminal ไปที่ RTR-1 แล้วรัน `route print` เพื่อดูว่ามีเส้นทางที่ถูกปิดใช้งานอยู่หรือไม่',
    'เปิดใช้งาน Static Route `10.0.15.0/255.255.255.0` -> `172.16.15.2` บน RTR-1 จากนั้นลอง ping อีกครั้ง จะพบ error ขากลับจาก RTR-2',
    'คลิกที่ `RTR-2` แล้วเพิ่ม Static Route กลับไปยังสำนักงานใหญ่: Destination `192.168.150.0`, Mask `255.255.255.0`, Next Hop `172.16.15.1`',
  ],
  solutionSummary:
    'เปิดใช้งาน Static Route ไปยัง 10.0.15.0/24 (next-hop 172.16.15.2) บน RTR-1 และเพิ่ม Static Route ขากลับไปยัง 192.168.150.0/24 (next-hop 172.16.15.1) บน RTR-2',
  en: {
    title: 'Missing Static Routes Between Two Routers',
    ticket:
      'After WAN maintenance between HQ router (RTR-1) and branch router (RTR-2), PC-1 can no longer reach branch server SRV-1 (10.0.15.10 / `branch.corp.local`), receiving Destination host unreachable.',
    goal: 'Restore static routes on both RTR-1 (forward route to `10.0.15.0/24`) and RTR-2 (return route to `192.168.150.0/24`) for two-way connectivity.',
    hints: [
      'Run `ping 10.0.15.10` from PC-1, then switch the terminal to RTR-1 and run `route print` to spot the disabled route.',
      'Enable the static route `10.0.15.0/255.255.255.0` -> `172.16.15.2` on RTR-1, then test again — you will hit a return-path error on RTR-2.',
      'Select `RTR-2` and add a static route back to HQ: Destination `192.168.150.0`, Mask `255.255.255.0`, Next Hop `172.16.15.1`.',
    ],
    solutionSummary:
      'Enable the forward static route to 10.0.15.0/24 (via 172.16.15.2) on RTR-1 and add the return static route to 192.168.150.0/24 (via 172.16.15.1) on RTR-2.',
    checkDescriptions: {
      's15-ping-rtr1': 'PC-1 can ping HQ Gateway RTR-1 (192.168.150.1)',
      's15-ping-srv': 'PC-1 can ping branch server SRV-1 (10.0.15.10)',
      's15-ping-branch': 'PC-1 can reach branch.corp.local',
      's15-http-branch': 'PC-1 can send HTTP traffic to branch.corp.local',
    },
    deviceNotes: {
      'pc-1': 'HQ Client PC (192.168.150.10)',
      'sw-1': 'HQ Access Switch',
      'rtr-1': 'HQ Router (static route to 10.0.15.0/24 is currently disabled)',
      'rtr-2': 'Branch Router (missing return static route to 192.168.150.0/24)',
      'srv-1': 'Branch Application & DNS Server (branch.corp.local)',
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
        gateway: '192.168.150.1',
        dnsServer: '10.0.15.10',
        dhcpEnabled: false,
        notes: 'เครื่องผู้ใช้สำนักงานใหญ่ (192.168.150.10)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:15:00:01',
            ip: '192.168.150.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 215,
        y: 200,
        notes: 'HQ Access Switch',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:15:01:01',
            adminUp: true,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:15:01:24',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 360,
        y: 200,
        notes: 'HQ Router (Static Route ไป 10.0.15.0/24 ถูกปิดใช้งานอยู่)',
        staticRoutes: [
          {
            id: 'r1-to-branch',
            enabled: false,
            destination: '10.0.15.0',
            subnetMask: '255.255.255.0',
            nextHop: '172.16.15.2',
          },
        ],
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:15:02:00',
            ip: '192.168.150.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:15:02:01',
            ip: '172.16.15.1',
            subnetMask: '255.255.255.252',
            adminUp: true,
          },
        ],
      },
      {
        id: 'rtr-2',
        name: 'RTR-2',
        type: 'router',
        x: 530,
        y: 200,
        notes: 'Branch Router (ขาด Static Route ขากลับไปยัง 192.168.150.0/24)',
        staticRoutes: [],
        interfaces: [
          {
            id: 'gi0/0',
            name: 'gi0/0',
            mac: '00:1A:2B:15:03:00',
            ip: '172.16.15.2',
            subnetMask: '255.255.255.252',
            adminUp: true,
          },
          {
            id: 'gi0/1',
            name: 'gi0/1',
            mac: '00:1A:2B:15:03:01',
            ip: '10.0.15.1',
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
        gateway: '10.0.15.1',
        dnsServer: '10.0.15.10',
        notes: 'Branch Application & DNS Server (branch.corp.local)',
        dnsRecords: [{ hostname: 'branch.corp.local', ip: '10.0.15.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:15:04:01',
            ip: '10.0.15.10',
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
        toDeviceId: 'rtr-2',
        toInterfaceId: 'gi0/0',
        up: true,
        label: 'WAN P2P',
      },
      {
        id: 'link-4',
        fromDeviceId: 'rtr-2',
        fromInterfaceId: 'gi0/1',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's15-ping-rtr1',
      description: 'PC-1 สามารถ ping HQ Gateway RTR-1 (192.168.150.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.150.1',
      expectSuccess: true,
    },
    {
      id: 's15-ping-srv',
      description: 'PC-1 สามารถ ping เซิร์ฟเวอร์สาขา SRV-1 (10.0.15.10) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '10.0.15.10',
      expectSuccess: true,
    },
    {
      id: 's15-ping-branch',
      description: 'PC-1 สามารถเข้าถึง branch.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'branch.corp.local',
      expectSuccess: true,
    },
    {
      id: 's15-http-branch',
      description: 'PC-1 สามารถส่งทราฟฟิก HTTP ไปยัง branch.corp.local ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: 'branch.corp.local',
      protocol: 'http',
      expectSuccess: true,
    },
  ],
  applySolution(topology: NetworkTopology): NetworkTopology {
    const next = cloneTopology(topology);
    const rtr1 = next.devices.find((d) => d.id === 'rtr-1');
    const r1Route = rtr1?.staticRoutes?.find((r) => r.id === 'r1-to-branch');
    if (r1Route) {
      r1Route.enabled = true;
    }
    const rtr2 = next.devices.find((d) => d.id === 'rtr-2');
    if (rtr2) {
      rtr2.staticRoutes = rtr2.staticRoutes ?? [];
      if (!rtr2.staticRoutes.some((r) => r.destination === '192.168.150.0')) {
        rtr2.staticRoutes.push({
          id: 'r2-to-hq',
          enabled: true,
          destination: '192.168.150.0',
          subnetMask: '255.255.255.0',
          nextHop: '172.16.15.1',
        });
      }
    }
    return next;
  },
};

const scenario16MultiFaultCapstone: Scenario = {
  id: 'scenario-16-multi-fault-capstone',
  number: 16,
  title: 'เคสรวม 3 ปัญหา (Capstone: VLAN + Stale DNS + Firewall HTTP)',
  category: 'multi-fault',
  difficulty: 'Intermediate',
  ticket:
    'หลังการย้ายโต๊ะและอัปเกรดระบบเมื่อคืน PC-1 เข้าใช้งานเว็บระบบปฏิบัติการ `ops.corp.local` (OPS-1) ไม่ได้เลย ทั้งที่เครื่องข้างเคียง PC-2 เชื่อมต่อวง LAN ได้ปกติ งานนี้มีปัญหาซ้อนกันหลายชั้น (L2 / DNS / Firewall) ให้ไล่ตรวจเป็นลำดับจนใช้งานได้ครบทั้ง ping, DNS และ HTTP',
  goal: 'แก้ปัญหาทั้ง 3 จุดให้ครบ: (1) VLAN ของพอร์ต PC-1 บน SW-1, (2) DNS Record เก่าของ `ops.corp.local` บน DNS-1 และ (3) กฎ FW-1 ที่บล็อก HTTP ไปยัง OPS-1',
  hints: [
    'เริ่มจากชั้น L2: PC-1 ติดต่อ PC-2 หรือ Gateway ไม่ได้ ให้ตรวจ VLAN ของพอร์ต `fa0/1` บน SW-1 (เปลี่ยนจาก `30` เป็น `10`)',
    'จากนั้นรัน `nslookup ops.corp.local` เทียบกับ IP จริงของ `OPS-1` (10.0.16.20) แล้วอัปเดตเรคคอร์ดบน `DNS-1` จาก `10.0.16.99` เป็น `10.0.16.20`',
    'สุดท้ายแม้ ping ได้แล้ว ให้ทดสอบ `curl http://ops.corp.local` จะพบกฎ `fw16-r3` บน `FW-1` บล็อก HTTP อยู่ ให้ปิดการใช้งาน `fw16-r3`',
  ],
  solutionSummary:
    'แก้ครบทั้ง 3 ปัญหา: (1) ย้าย fa0/1 บน SW-1 จาก VLAN 30 เป็น VLAN 10, (2) อัปเดต DNS A-Record ops.corp.local บน DNS-1 เป็น 10.0.16.20, (3) ปิดการใช้งานกฎ fw16-r3 (DENY HTTP) บน FW-1',
  en: {
    title: 'Multi-Fault Capstone (VLAN + Stale DNS + HTTP Firewall)',
    ticket:
      'After last night\'s desk move and system upgrade, PC-1 cannot reach the operations portal `ops.corp.local` (OPS-1), while neighboring PC-2 works fine on the LAN. Multiple layers are broken (L2 / DNS / Firewall) — troubleshoot methodically until ping, DNS, and HTTP all pass.',
    goal: 'Fix all 3 faults: (1) PC-1\'s switch port VLAN on SW-1, (2) the stale DNS A-record for `ops.corp.local` on DNS-1, and (3) the FW-1 rule blocking HTTP to OPS-1.',
    hints: [
      'Start at L2: PC-1 cannot reach PC-2 or the gateway. Check `fa0/1` on SW-1 and change VLAN from `30` to `10`.',
      'Next, run `nslookup ops.corp.local` and compare against OPS-1\'s real IP (10.0.16.20). Update `DNS-1` from `10.0.16.99` to `10.0.16.20`.',
      'Finally, even after ping works, run `curl http://ops.corp.local` — FW-1 rule `fw16-r3` blocks HTTP. Disable `fw16-r3`.',
    ],
    solutionSummary:
      'Resolve all 3 faults: (1) change SW-1 fa0/1 from VLAN 30 to 10, (2) update ops.corp.local A-record on DNS-1 to 10.0.16.20, (3) disable fw16-r3 (DENY HTTP) on FW-1.',
    checkDescriptions: {
      's16-ping-gw': 'PC-1 can ping Default Gateway (192.168.160.1)',
      's16-dns-ops': 'Resolve ops.corp.local to 10.0.16.20',
      's16-ping-ops': 'PC-1 can ping ops.corp.local',
      's16-http-ops': 'PC-1 can send HTTP traffic to ops.corp.local',
    },
    deviceNotes: {
      'pc-1': 'Operations PC (connected to SW-1 fa0/1)',
      'pc-2': 'Neighboring PC (VLAN 10 working normally)',
      'sw-1': 'Access Switch (fa0/1 is mistakenly in VLAN 30 instead of 10)',
      'fw-1': 'Firewall (blocks HTTP to OPS-1 via rule fw16-r3)',
      'sw-2': 'Server Zone Switch (10.0.16.0/24)',
      'dns-1': 'Internal DNS Server (ops.corp.local record still points to old IP 10.0.16.99)',
      'ops-1': 'Operations Web Server (migrated to 10.0.16.20)',
    },
    firewallRuleDescriptions: {
      'fw16-r1': 'Allow LAN DNS queries to DNS-1',
      'fw16-r2': 'Allow LAN ICMP echo to OPS-1',
      'fw16-r3': 'Temporary HTTP block on OPS-1 during upgrade',
      'fw16-r4': 'Allow LAN HTTP traffic to OPS-1',
    },
  },
  initialTopology: {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 85,
        y: 120,
        gateway: '192.168.160.1',
        dnsServer: '10.0.16.53',
        dhcpEnabled: true,
        notes: 'เครื่องฝ่ายปฏิบัติการ (ต่อเข้าพอร์ต fa0/1 ของ SW-1)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:16:00:01',
            ip: '192.168.160.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'pc-2',
        name: 'PC-2',
        type: 'pc',
        x: 85,
        y: 280,
        gateway: '192.168.160.1',
        dnsServer: '10.0.16.53',
        dhcpEnabled: true,
        notes: 'เครื่องข้างเคียง (VLAN 10 ใช้งานปกติ)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:16:00:02',
            ip: '192.168.160.11',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 220,
        y: 200,
        notes: 'Access Switch (พอร์ต fa0/1 ถูกตั้งเป็น VLAN 30 แทนที่จะเป็น 10)',
        interfaces: [
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:16:01:01',
            adminUp: true,
            vlan: 30,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:16:01:02',
            adminUp: true,
            vlan: 10,
          },
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:16:01:24',
            adminUp: true,
            vlan: 10,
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
        notes: 'Firewall (มีกฎ fw16-r3 บล็อก HTTP ไปยัง OPS-1 ค้างอยู่)',
        firewallRules: [
          {
            id: 'fw16-r1',
            enabled: true,
            action: 'allow',
            protocol: 'dns',
            source: '192.168.160.0/24',
            destination: '10.0.16.53',
            description: 'Allow LAN DNS queries to DNS-1',
          },
          {
            id: 'fw16-r2',
            enabled: true,
            action: 'allow',
            protocol: 'icmp',
            source: '192.168.160.0/24',
            destination: '10.0.16.20',
            description: 'Allow LAN ICMP echo to OPS-1',
          },
          {
            id: 'fw16-r3',
            enabled: true,
            action: 'deny',
            protocol: 'http',
            source: '192.168.160.0/24',
            destination: '10.0.16.20',
            description: 'Temporary HTTP block on OPS-1 during upgrade',
          },
          {
            id: 'fw16-r4',
            enabled: true,
            action: 'allow',
            protocol: 'http',
            source: '192.168.160.0/24',
            destination: '10.0.16.20',
            description: 'Allow LAN HTTP traffic to OPS-1',
          },
        ],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:16:02:00',
            ip: '192.168.160.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'eth1',
            name: 'eth1',
            mac: '00:1A:2B:16:02:01',
            ip: '10.0.16.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-2',
        name: 'SW-2',
        type: 'switch',
        x: 530,
        y: 200,
        notes: 'Server Zone Switch (10.0.16.0/24)',
        interfaces: [
          {
            id: 'fa0/24',
            name: 'fa0/24',
            mac: '00:1A:2B:16:03:24',
            adminUp: true,
          },
          {
            id: 'fa0/1',
            name: 'fa0/1',
            mac: '00:1A:2B:16:03:01',
            adminUp: true,
          },
          {
            id: 'fa0/2',
            name: 'fa0/2',
            mac: '00:1A:2B:16:03:02',
            adminUp: true,
          },
        ],
      },
      {
        id: 'dns-1',
        name: 'DNS-1',
        type: 'server',
        x: 695,
        y: 115,
        gateway: '10.0.16.1',
        dnsServer: '10.0.16.53',
        notes: 'Internal DNS Server (เรคคอร์ด ops.corp.local ยังชี้ IP เก่า 10.0.16.99)',
        dnsRecords: [{ hostname: 'ops.corp.local', ip: '10.0.16.99' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:16:04:01',
            ip: '10.0.16.53',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'ops-1',
        name: 'OPS-1',
        type: 'server',
        x: 695,
        y: 285,
        gateway: '10.0.16.1',
        dnsServer: '10.0.16.53',
        notes: 'Operations Web Server (ย้ายมาใช้ IP 10.0.16.20 แล้ว)',
        interfaces: [
          {
            id: 'eth0',
            name: 'eth0',
            mac: '00:1A:2B:16:05:01',
            ip: '10.0.16.20',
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
        toDeviceId: 'fw-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-4',
        fromDeviceId: 'fw-1',
        fromInterfaceId: 'eth1',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/24',
        up: true,
      },
      {
        id: 'link-5',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/1',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'link-6',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'ops-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  },
  checks: [
    {
      id: 's16-ping-gw',
      description: 'PC-1 สามารถ ping Default Gateway (192.168.160.1) ได้',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: '192.168.160.1',
      expectSuccess: true,
    },
    {
      id: 's16-dns-ops',
      description: 'แปลงชื่อ ops.corp.local เป็น 10.0.16.20 ได้สำเร็จ',
      type: 'dns',
      fromDeviceId: 'pc-1',
      hostname: 'ops.corp.local',
      expectedIp: '10.0.16.20',
    },
    {
      id: 's16-ping-ops',
      description: 'PC-1 สามารถ ping ไปยัง ops.corp.local ได้สำเร็จ',
      type: 'ping',
      fromDeviceId: 'pc-1',
      target: 'ops.corp.local',
      expectSuccess: true,
    },
    {
      id: 's16-http-ops',
      description: 'PC-1 สามารถส่งทราฟฟิก HTTP ไปยัง ops.corp.local ได้สำเร็จ',
      type: 'traffic',
      fromDeviceId: 'pc-1',
      target: 'ops.corp.local',
      protocol: 'http',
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
    const dns = next.devices.find((d) => d.id === 'dns-1');
    const record = dns?.dnsRecords?.find(
      (r) => r.hostname.toLowerCase() === 'ops.corp.local'
    );
    if (record) {
      record.ip = '10.0.16.20';
    }
    const fw = next.devices.find((d) => d.id === 'fw-1');
    const denyHttp = fw?.firewallRules?.find((r) => r.id === 'fw16-r3');
    if (denyHttp) {
      denyHttp.enabled = false;
    }
    return next;
  },
};

export const EXTRA_SCENARIOS: Scenario[] = [
  scenario10WrongDhcpOptions,
  scenario11ReturnPath,
  scenario12FirewallProtocol,
  scenario13VlanIsolation,
  scenario14RouterIfDown,
  scenario15StaticRouting,
  scenario16MultiFaultCapstone,
];

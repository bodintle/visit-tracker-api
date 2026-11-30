// visit-tracker-api/seed.js
require('dotenv').config();
const path = require('path');
process.env.GOOGLE_APPLICATION_CREDENTIALS = path.join(__dirname, 'serviceAccountKey.json');

const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');

initializeApp({ projectId: 'web-visit-tracker-cd71d' });
const db = getFirestore();

// รหัสเว็บไซต์ทั้ง 3 ตัวของคุณ
const TARGET_WEB_IDS = [
    'WEB-1795920054553',
    'WEB-1795927691879',
    'WEB-1795939410343',
];

const DEVICES = ['Desktop', 'Mobile', 'Tablet'];
const BROWSERS = ['Chrome', 'Safari', 'Edge', 'Firefox'];
const SAMPLE_IPS = [
    '182.232.10.45', '49.228.114.22', '171.96.201.88',
    '223.24.160.12', '1.46.135.99', '110.168.74.31'
];

// ฟังก์ชันสุ่มค่าจาก Array
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const randomDateThisYear = () => {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1, 0, 0, 0); // วันที่ 1 ม.ค. เวลา 00:00:00 ของปีนี้

    const startMs = startOfYear.getTime();
    const nowMs = now.getTime();

    // สุ่มตัวเลขมิลลิวินาทีระหว่างต้นปีจนถึงปัจจุบัน
    const randomMs = startMs + Math.floor(Math.random() * (nowMs - startMs));
    return new Date(randomMs);
};

async function seedVisits() {
    console.log('กำลังดึงข้อมูลเว็บไซต์ทั้ง 3 รายการ...');
    const webMap = {};

    // 1. ดึงชื่อเว็บและโดเมนจริงจาก Firebase มาเตรียมไว้
    for (const id of TARGET_WEB_IDS) {
        const snap = await db.collection('websites').doc(id).get();
        if (snap.exists) {
            webMap[id] = snap.data();
        } else {
            console.warn(`คำเตือน: ไม่พบรหัส ${id} ในฐานข้อมูล (จะข้ามรหัสนี้)`);
        }
    }

    const validIds = Object.keys(webMap);
    if (validIds.length === 0) {
        console.error('ไม่พบข้อมูลเว็บไซต์เลย ยกเลิกการทำงาน');
        return;
    }

    console.log('กำลังสร้างข้อมูลจำลอง 100 แถว...');
    const batch = db.batch(); // ใช้ Batch เพื่อบันทึกทีเดียว 100 แถวพร้อมกันอย่างรวดเร็ว
    const countPerWeb = {};

    for (let i = 0; i < 100; i++) {
        const webId = pickRandom(validIds);
        const webInfo = webMap[webId];
        const domain = webInfo.allowedDomains?.[0] || 'localhost';
        const randomDate = randomDateThisYear();

        // นับยอดสะสมของแต่ละเว็บเพื่อเอาไปอัปเดต totalVisits
        countPerWeb[webId] = (countPerWeb[webId] || 0) + 1;

        const newVisitRef = db.collection('page_visits').doc();
        batch.set(newVisitRef, {
            websiteId: webId,
            website: webInfo.website,
            domain: domain,
            ipAddress: pickRandom(SAMPLE_IPS),
            device: pickRandom(DEVICES),
            browser: pickRandom(BROWSERS),
            visitedAt: Timestamp.fromDate(randomDate), // เก็บเป็น Timestamp ของ Firebase
        });
    }

    // อัปเดตยอดรวม totalVisits ในเอกสาร websites ให้ตรงกับจำนวนที่สุ่มเพิ่มเข้าไป
    for (const [webId, addedCount] of Object.entries(countPerWeb)) {
        const webRef = db.collection('websites').doc(webId);
        batch.update(webRef, {
            totalVisits: FieldValue.increment(addedCount),
        });
    }

    await batch.commit();
    console.log('สร้างข้อมูลผู้เข้าชม 100 แถว และอัปเดตยอดรวมสำเร็จเรียบร้อย!');
    console.log('สรุปจำนวนที่เพิ่มแต่ละเว็บ:', countPerWeb);
}

seedVisits().catch(console.error);

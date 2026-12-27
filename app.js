// Registrasi Service Worker untuk dukungan PWA & Offline
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('Service Worker terdaftar'))
            .catch((err) => console.warn('Gagal mendaftarkan Service Worker:', err));
    });
}

// Data awal (Mock Data) jika Local Storage masih kosong
const defaultData = [
    { id: '1', nama: 'Ahmad Fauzi', masuk: '2026-12-01', hp: 1, jumlah: 50, status: 'lunas' },
    { id: '2', nama: 'Siti Rahmawati', masuk: '2026-12-03', hp: 2, jumlah: 50, status: 'lunas' },
    { id: '3', nama: 'Rizky Pratama', masuk: '2026-12-05', hp: 1, jumlah: 50, status: 'belum' },
    { id: '4', nama: 'Dewi Lestari', masuk: '2026-12-10', hp: 3, jumlah: 50, status: 'lunas' },
    { id: '5', nama: 'Hendro Wijaya', masuk: '2026-12-12', hp: 2, jumlah: 50, status: 'belum' }
];

// State Aplikasi
let members = [];
let currentFilter = 'semua';
let deleteTargetId = null;

// Muat data dari Local Storage saat halaman dibuka
function loadData() {
    const savedTitle = localStorage.getItem('wifi_iuran_title');
    if (savedTitle) {
        const titleEl = document.getElementById('appTitle');
        if (titleEl) titleEl.textContent = savedTitle;
        document.title = `${savedTitle} - Manajemen Pelanggan`;
    }

    const saved = localStorage.getItem('wifi_iuran_data');
    if (saved) {
        try {
            members = JSON.parse(saved);
        } catch (e) {
            members = [...defaultData];
        }
    } else {
        members = [...defaultData];
        persistData();
    }
    updateDashboard();
    renderTable();
}

// Simpan data ke Local Storage
function persistData() {
    localStorage.setItem('wifi_iuran_data', JSON.stringify(members));
}

// Format angka menjadi Saudi Riyal (SAR)
function formatRupiah(angka) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'SAR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(angka);
}

// Format tanggal Indonesia yang rapi
function formatDate(dateString) {
    if (!dateString) return '-';
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
}

// Update Ringkasan Kartu & Bar Progres Minimalis
function updateDashboard() {
    let totalCollected = 0;
    let totalPending = 0;
    let countLunas = 0;
    let countPending = 0;

    members.forEach(item => {
        const nominal = Number(item.jumlah) || 0;
        if (item.status === 'lunas') {
            totalCollected += nominal;
            countLunas++;
        } else {
            totalPending += nominal;
            countPending++;
        }
    });

    const totalAll = totalCollected + totalPending;
    const percent = totalAll > 0 ? Math.round((totalCollected / totalAll) * 100) : 0;
    const pendingPercent = totalAll > 0 ? 100 - percent : 0;

    document.getElementById('totalCollected').textContent = formatRupiah(totalCollected);
    document.getElementById('collectedCount').textContent = `${countLunas} dari ${members.length} anggota lunas`;

    document.getElementById('totalPending').textContent = formatRupiah(totalPending);
    document.getElementById('pendingCount').textContent = `${countPending} tagihan belum lunas`;

    document.getElementById('progressPercent').textContent = `${percent}%`;
    document.getElementById('barLunas').style.width = `${percent}%`;
    document.getElementById('barPending').style.width = `${pendingPercent}%`;
    document.getElementById('progressSubtitle').textContent = totalAll > 0 ? `Terkumpul ${formatRupiah(totalCollected)} dari ${formatRupiah(totalAll)}` : 'Belum ada data';

    // Update angka jumlah di floating bar filter
    const badgeSemua = document.getElementById('badge-semua');
    const badgeLunas = document.getElementById('badge-lunas');
    const badgeBelum = document.getElementById('badge-belum');
    if (badgeSemua) badgeSemua.textContent = members.length;
    if (badgeLunas) badgeLunas.textContent = countLunas;
    if (badgeBelum) badgeBelum.textContent = countPending;
}

// Atur filter status
function setFilter(status) {
    currentFilter = status;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('bg-slate-900', 'text-white', 'font-semibold', 'shadow-sm');
        btn.classList.add('text-slate-500', 'font-medium', 'hover:text-slate-900', 'hover:bg-slate-100/80');
    });
    const activeBtn = document.getElementById(`filter-${status}`);
    activeBtn.classList.add('bg-slate-900', 'text-white', 'font-semibold', 'shadow-sm');
    activeBtn.classList.remove('text-slate-500', 'font-medium', 'hover:text-slate-900', 'hover:bg-slate-100/80');

    // Sesuaikan warna badge agar tetap kontras dengan tombol aktif
    const badgeSemua = document.getElementById('badge-semua');
    const badgeLunas = document.getElementById('badge-lunas');
    const badgeBelum = document.getElementById('badge-belum');
    if (badgeSemua) badgeSemua.className = status === 'semua' ? 'px-1 py-0.5 rounded text-[9px] font-bold bg-white/20 text-white leading-none' : 'px-1 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600 leading-none';
    if (badgeLunas) badgeLunas.className = status === 'lunas' ? 'px-1 py-0.5 rounded text-[9px] font-bold bg-white/20 text-white leading-none' : 'px-1 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 leading-none';
    if (badgeBelum) badgeBelum.className = status === 'belum' ? 'px-1 py-0.5 rounded text-[9px] font-bold bg-white/20 text-white leading-none' : 'px-1 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 leading-none';

    renderTable();
}

// Render Tabel Data
function renderTable() {
    const tbody = document.getElementById('tableBody');
    const emptyState = document.getElementById('emptyState');
    const searchQuery = document.getElementById('searchInput').value.toLowerCase();

    const filtered = members.filter(item => {
        const matchesSearch = item.nama.toLowerCase().includes(searchQuery);
        const matchesFilter = currentFilter === 'semua' || item.status === currentFilter;
        return matchesSearch && matchesFilter;
    });

    tbody.innerHTML = '';

    if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    filtered.forEach(item => {
        const isLunas = item.status === 'lunas';
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-50/70 transition-colors duration-200 group';

        // Inisial Nama untuk avatar minimalis berwarna pastel
        const initials = item.nama
            .split(' ')
            .map(word => word[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);

        const avatarColors = [
            'bg-indigo-50 text-indigo-600 ring-indigo-100',
            'bg-emerald-50 text-emerald-600 ring-emerald-100',
            'bg-amber-50 text-amber-600 ring-amber-100',
            'bg-rose-50 text-rose-600 ring-rose-100',
            'bg-sky-50 text-sky-600 ring-sky-100',
            'bg-violet-50 text-violet-600 ring-violet-100'
        ];
        let hash = 0;
        for (let i = 0; i < item.nama.length; i++) {
            hash = item.nama.charCodeAt(i) + ((hash << 5) - hash);
        }
        const avatarStyle = avatarColors[Math.abs(hash) % avatarColors.length];

        tr.innerHTML = `
            <td class="px-5 sm:px-6 py-4 whitespace-nowrap">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full ${avatarStyle} ring-1 font-semibold text-[11px] flex items-center justify-center shrink-0">
                        ${initials}
                    </div>
                    <span class="font-medium text-slate-800 tracking-tight">${escapeHtml(item.nama)}</span>
                </div>
            </td>
            <td class="px-4 sm:px-6 py-4 whitespace-nowrap text-slate-500 text-xs sm:text-sm">
                ${formatDate(item.masuk)}
            </td>
            <td class="px-4 sm:px-6 py-4 whitespace-nowrap">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/60 text-slate-600 text-xs font-medium">
                    <i class="ph ph-device-mobile text-slate-400"></i>
                    ${item.hp || item.bulan ? (item.hp || item.bulan) + ' HP' : '-'}
                </span>
            </td>
            <td class="px-4 sm:px-6 py-4 whitespace-nowrap font-semibold text-slate-900 tabular-nums">
                ${formatRupiah(item.jumlah)}
            </td>
            <td class="px-4 sm:px-6 py-4 whitespace-nowrap">
                <button onclick="toggleStatus('${item.id}')" title="Klik untuk ubah status"
                    class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all active:scale-95 ${
                        isLunas 
                        ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200/60 hover:bg-emerald-100/70' 
                        : 'bg-amber-50/70 text-amber-700 border-amber-200/60 hover:bg-amber-100/70'
                    }">
                    <span class="w-1.5 h-1.5 rounded-full ${isLunas ? 'bg-emerald-500' : 'bg-amber-500'}"></span>
                    ${isLunas ? 'Lunas' : 'Belum Lunas'}
                </button>
            </td>
            <td class="px-5 sm:px-6 py-4 whitespace-nowrap text-right">
                <div class="flex items-center justify-end gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                    <button onclick="openModal('${item.id}')" class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/80 transition-colors" title="Edit">
                        <i class="ph ph-pencil-simple text-base"></i>
                    </button>
                    <button onclick="askDelete('${item.id}')" class="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50/80 transition-colors" title="Hapus">
                        <i class="ph ph-trash text-base"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Fungsi keamanan sederhana untuk mencegah XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Ubah status Lunas / Belum Lunas langsung dari tabel
function toggleStatus(id) {
    const index = members.findIndex(m => m.id === id);
    if (index !== -1) {
        members[index].status = members[index].status === 'lunas' ? 'belum' : 'lunas';
        persistData();
        updateDashboard();
        renderTable();
        showToast('Status pembayaran diperbarui');
    }
}

// Modal Tambah / Edit
function openModal(id = null) {
    const modal = document.getElementById('formModal');
    const title = document.getElementById('modalTitle');
    const form = document.getElementById('memberForm');
    form.reset();

    if (id) {
        const item = members.find(m => m.id === id);
        if (item) {
            title.textContent = 'Edit Data Anggota';
            document.getElementById('editId').value = item.id;
            document.getElementById('inputNama').value = item.nama;
            document.getElementById('inputMasuk').value = item.masuk;
            document.getElementById('inputHp').value = item.hp || item.bulan || 1;
            document.getElementById('inputJumlah').value = item.jumlah;
            document.getElementById('inputStatus').value = item.status;
        }
    } else {
        title.textContent = 'Tambah Anggota Baru';
        document.getElementById('editId').value = '';
        const today = new Date();
        document.getElementById('inputMasuk').value = today.toISOString().split('T')[0];
        document.getElementById('inputHp').value = 1;
        document.getElementById('inputJumlah').value = 50;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeModal() {
    const modal = document.getElementById('formModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

// Simpan data dari Form
function saveData(event) {
    event.preventDefault();
    const id = document.getElementById('editId').value;
    const nama = document.getElementById('inputNama').value.trim();
    const masuk = document.getElementById('inputMasuk').value;
    const hp = Number(document.getElementById('inputHp').value) || 1;
    const jumlah = Number(document.getElementById('inputJumlah').value);
    const status = document.getElementById('inputStatus').value;

    if (id) {
        const index = members.findIndex(m => m.id === id);
        if (index !== -1) {
            members[index] = { id, nama, masuk, hp, jumlah, status };
            showToast('Data anggota berhasil diperbarui');
        }
    } else {
        const newMember = {
            id: Date.now().toString(),
            nama,
            masuk,
            hp,
            jumlah,
            status
        };
        members.unshift(newMember);
        showToast('Anggota baru ditambahkan');
    }

    persistData();
    updateDashboard();
    renderTable();
    closeModal();
}

// Modal Konfirmasi Hapus
function askDelete(id) {
    deleteTargetId = id;
    const modal = document.getElementById('deleteModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    document.getElementById('confirmDeleteBtn').onclick = () => {
        members = members.filter(m => m.id !== deleteTargetId);
        persistData();
        updateDashboard();
        renderTable();
        closeDeleteModal();
        showToast('Data anggota telah dihapus');
    };
}

function closeDeleteModal() {
    const modal = document.getElementById('deleteModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    deleteTargetId = null;
}

// Modal Ganti Nama Aplikasi / WiFi
function openTitleModal() {
    const currentTitle = document.getElementById('appTitle').textContent;
    document.getElementById('inputAppTitle').value = currentTitle;
    const modal = document.getElementById('titleModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => document.getElementById('inputAppTitle').focus(), 100);
}

function closeTitleModal() {
    const modal = document.getElementById('titleModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function saveAppTitle(event) {
    event.preventDefault();
    const newTitle = document.getElementById('inputAppTitle').value.trim();
    if (newTitle) {
        document.getElementById('appTitle').textContent = newTitle;
        document.title = `${newTitle} - Manajemen Pelanggan`;
        localStorage.setItem('wifi_iuran_title', newTitle);
        closeTitleModal();
        showToast('Nama WiFi berhasil diperbarui');
    }
}

// Notifikasi Toast
let toastTimeout;
function showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toastMessage').textContent = message;
    toast.classList.remove('translate-y-20', 'opacity-0');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.add('translate-y-20', 'opacity-0');
    }, 2500);
}

// Inisialisasi aplikasi saat DOM selesai dimuat
window.onload = loadData;

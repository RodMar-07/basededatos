import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import './Dashboard.css';
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import {
  LayoutDashboard, Users, Package, FileText, ShoppingCart, Wrench, ShieldCheck,
  LogOut, Plus, Pencil, Trash2, CheckCircle, Search, DollarSign, Rocket,
  X, Download,
} from 'lucide-react';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO_REGEX = /^[0-9+()\-\s]{7,15}$/;

const generarCodigo = (prefijo) => `${prefijo}-${Math.floor(1000 + Math.random() * 9000)}`;

const NAV_ITEMS = {
  admin: [
    { id: 'panel', label: 'Panel de Control', icon: LayoutDashboard },
    { id: 'clientes', label: 'Clientes', icon: Users },
    { id: 'productos', label: 'Productos', icon: Package },
    { id: 'pedidos', label: 'Gestión de Pedidos', icon: ShoppingCart },
    { id: 'tecnicos', label: 'Asignación de Técnicos', icon: Wrench },
    { id: 'usuarios', label: 'Usuarios', icon: ShieldCheck },
    { id: 'reportes', label: 'Reportes', icon: FileText },
  ],
  basico: [
    { id: 'pedidos', label: 'Gestión de Pedidos', icon: ShoppingCart },
    { id: 'tecnicos', label: 'Asignación de Técnicos', icon: Wrench },
  ],
};

export default function Dashboard({ perfil, onSalir }) {
  const userRole = perfil.rol;
  const userEmail = perfil.email;
  const userNombre = perfil.nombre || perfil.email;

  const [seccionActiva, setSeccionActiva] = useState(userRole === 'admin' ? 'panel' : 'pedidos');

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);

  // --- modales / formularios ---
  const [modalClienteAbierto, setModalClienteAbierto] = useState(false);
  const [clienteEditando, setClienteEditando] = useState(null);
  const [formCliente, setFormCliente] = useState({ nombre: '', correo: '', telefono: '', direccion: '' });
  const [erroresCliente, setErroresCliente] = useState({});

  const [modalProductoAbierto, setModalProductoAbierto] = useState(false);
  const [productoEditando, setProductoEditando] = useState(null);
  const [formProducto, setFormProducto] = useState({ nombre: '', descripcion: '', precio: '', stock: '' });
  const [erroresProducto, setErroresProducto] = useState({});

  const [modalPedidoAbierto, setModalPedidoAbierto] = useState(false);
  const [formPedido, setFormPedido] = useState({ cliente_nombre: '' });

  const [modalTecnicoAbierto, setModalTecnicoAbierto] = useState(false);
  const [formTecnico, setFormTecnico] = useState({ nombre: '', especialidad: '' });

  const [busquedaUsuarios, setBusquedaUsuarios] = useState('');

  useEffect(() => {
    (async () => {
      setCargando(true);
      if (userRole === 'admin') {
        await Promise.all([fetchClientes(), fetchProductos(), fetchUsuarios()]);
      }
      await Promise.all([fetchPedidos(), fetchTecnicos()]);
      setCargando(false);
    })();

    if (!window.jspdf) {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      script.async = true;
      document.body.appendChild(script);
    }
    if (!window.XLSX) {
      const scriptXlsx = document.createElement('script');
      scriptXlsx.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      scriptXlsx.async = true;
      document.body.appendChild(scriptXlsx);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole]);

  // --- FETCH ---
  const fetchClientes = async () => {
    const { data, error } = await supabase.from('clientes').select('*').order('id', { ascending: true });
    if (!error) setClientes(data);
  };
  const fetchProductos = async () => {
    const { data, error } = await supabase.from('productos').select('*').order('id', { ascending: true });
    if (!error) setProductos(data);
  };
  const fetchPedidos = async () => {
    const { data, error } = await supabase.from('pedidos').select('*').order('id', { ascending: false });
    if (!error) setPedidos(data);
  };
  const fetchTecnicos = async () => {
    const { data, error } = await supabase.from('tecnicos').select('*').order('id', { ascending: true });
    if (!error) setTecnicos(data);
  };
  const fetchUsuarios = async () => {
    const { data, error } = await supabase.from('perfiles').select('*').order('created_at', { ascending: false });
    if (!error) setUsuarios(data);
  };

  // --- VALIDACIÓN ---
  const validarCliente = () => {
    const errs = {};
    if (formCliente.nombre.trim().length < 3) errs.nombre = 'Mínimo 3 caracteres.';
    if (!EMAIL_REGEX.test(formCliente.correo)) errs.correo = 'Correo inválido.';
    if (!TELEFONO_REGEX.test(formCliente.telefono)) errs.telefono = 'Teléfono inválido (7-15 dígitos).';
    if (formCliente.direccion.trim().length < 5) errs.direccion = 'Dirección demasiado corta.';
    setErroresCliente(errs);
    return Object.keys(errs).length === 0;
  };

  const validarProducto = () => {
    const errs = {};
    if (formProducto.nombre.trim().length < 2) errs.nombre = 'Nombre requerido.';
    if (formProducto.descripcion.trim().length < 3) errs.descripcion = 'Descripción muy corta.';
    if (isNaN(formProducto.precio) || Number(formProducto.precio) < 0) errs.precio = 'Precio inválido.';
    if (isNaN(formProducto.stock) || Number(formProducto.stock) < 0 || !Number.isInteger(Number(formProducto.stock))) errs.stock = 'Stock debe ser un entero ≥ 0.';
    setErroresProducto(errs);
    return Object.keys(errs).length === 0;
  };

  // --- CRUD CLIENTES ---
  const guardarCliente = async (e) => {
    e.preventDefault();
    if (!validarCliente()) return;
    const payload = { nombre: formCliente.nombre.trim(), correo: formCliente.correo.trim(), telefono: formCliente.telefono.trim(), direccion: formCliente.direccion.trim() };
    if (clienteEditando) {
      const { error } = await supabase.from('clientes').update(payload).eq('id', clienteEditando.id);
      if (!error) fetchClientes();
    } else {
      const { error } = await supabase.from('clientes').insert([payload]);
      if (!error) fetchClientes();
    }
    setModalClienteAbierto(false);
  };

  const eliminarCliente = async (id) => {
    if (window.confirm('¿Eliminar este cliente?')) {
      const { error } = await supabase.from('clientes').delete().eq('id', id);
      if (!error) fetchClientes();
    }
  };

  // --- CRUD PRODUCTOS ---
  const guardarProducto = async (e) => {
    e.preventDefault();
    if (!validarProducto()) return;
    const datosProducto = {
      nombre: formProducto.nombre.trim(), descripcion: formProducto.descripcion.trim(),
      precio: parseFloat(formProducto.precio), stock: parseInt(formProducto.stock, 10),
    };
    if (productoEditando) {
      const { error } = await supabase.from('productos').update(datosProducto).eq('id', productoEditando.id);
      if (!error) fetchProductos();
    } else {
      const { error } = await supabase.from('productos').insert([datosProducto]);
      if (!error) fetchProductos();
    }
    setModalProductoAbierto(false);
  };

  const eliminarProducto = async (id) => {
    if (window.confirm('¿Eliminar este producto?')) {
      const { error } = await supabase.from('productos').delete().eq('id', id);
      if (!error) fetchProductos();
    }
  };

  // --- CRUD PEDIDOS ---
  const crearPedido = async (e) => {
    e.preventDefault();
    if (formPedido.cliente_nombre.trim().length < 2) return;
    const payload = { codigo: generarCodigo('ORD'), cliente_nombre: formPedido.cliente_nombre.trim(), estado: 'Pendiente', fecha: new Date().toISOString().slice(0, 10) };
    const { error } = await supabase.from('pedidos').insert([payload]);
    if (!error) fetchPedidos();
    setModalPedidoAbierto(false);
    setFormPedido({ cliente_nombre: '' });
  };

  const actualizarEstadoPedido = async (id, nuevoEstado) => {
    const { error } = await supabase.from('pedidos').update({ estado: nuevoEstado }).eq('id', id);
    if (!error) fetchPedidos();
  };

  // --- CRUD TECNICOS ---
  const crearTecnico = async (e) => {
    e.preventDefault();
    if (formTecnico.nombre.trim().length < 3 || formTecnico.especialidad.trim().length < 3) return;
    const payload = { codigo: generarCodigo('TEC'), nombre: formTecnico.nombre.trim(), especialidad: formTecnico.especialidad.trim(), disponible: true };
    const { error } = await supabase.from('tecnicos').insert([payload]);
    if (!error) fetchTecnicos();
    setModalTecnicoAbierto(false);
    setFormTecnico({ nombre: '', especialidad: '' });
  };

  const alternarDisponibilidadTecnico = async (id, disponibleActual) => {
    const { error } = await supabase.from('tecnicos').update({ disponible: !disponibleActual }).eq('id', id);
    if (!error) fetchTecnicos();
  };

  // --- USUARIOS (solo admin) ---
  const cambiarRolUsuario = async (id, nuevoRol) => {
    if (id === perfil.id) {
      alert('No puedes cambiar tu propio rol.');
      return;
    }
    if (!window.confirm(`¿Confirmas cambiar el rol a "${nuevoRol}"?`)) return;
    const { error } = await supabase.from('perfiles').update({ rol: nuevoRol }).eq('id', id);
    if (error) alert('Error: ' + error.message);
    else fetchUsuarios();
  };

  const usuariosFiltrados = useMemo(() => {
    const q = busquedaUsuarios.trim().toLowerCase();
    if (!q) return usuarios;
    return usuarios.filter(u => (u.email || '').toLowerCase().includes(q) || (u.nombre || '').toLowerCase().includes(q));
  }, [usuarios, busquedaUsuarios]);

  // --- UTILIDADES ---
  const abrirModalCliente = (cliente = null) => {
    setErroresCliente({});
    if (cliente) { setClienteEditando(cliente); setFormCliente(cliente); }
    else { setClienteEditando(null); setFormCliente({ nombre: '', correo: '', telefono: '', direccion: '' }); }
    setModalClienteAbierto(true);
  };

  const abrirModalProducto = (producto = null) => {
    setErroresProducto({});
    if (producto) { setProductoEditando(producto); setFormProducto(producto); }
    else { setProductoEditando(null); setFormProducto({ nombre: '', descripcion: '', precio: '', stock: '' }); }
    setModalProductoAbierto(true);
  };

  const calcularIngresosTotales = () => productos.reduce((total, p) => total + (p.precio * p.stock), 0);
  const pedidosPendientes = pedidos.filter(p => p.estado === 'Pendiente').length;

  const generarReportePDF = () => {
    const { jsPDF } = window.jspdf || {};
    if (!jsPDF) { alert('La librería PDF aún se está cargando. Intenta de nuevo en unos segundos.'); return; }
    const doc = new jsPDF();
    const fechaActual = new Date().toLocaleDateString();

    doc.setFillColor(10, 14, 23);
    doc.rect(0, 0, 210, 35, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.text('SISTEMA INNOVA - REPORTE EJECUTIVO', 14, 22);
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(10);
    doc.text(`Fecha de emisión: ${fechaActual}`, 14, 45);
    doc.text(`Generado por: ${userNombre}`, 14, 51);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(14, 58, 182, 25, 3, 3, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('Resumen General del Sistema:', 20, 68);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.text(`Total Clientes: ${clientes.length}`, 20, 76);
    doc.text(`Productos Activos: ${productos.length}`, 80, 76);
    doc.text(`Valor Inventario: $${calcularIngresosTotales().toFixed(2)}`, 140, 76);
    doc.setFont(undefined, 'bold');
    doc.setFontSize(14);
    doc.text('Inventario Actual de Productos', 14, 98);
    let y = 106;
    doc.setFontSize(10);
    doc.setFillColor(226, 232, 240);
    doc.rect(14, y, 182, 8, 'F');
    doc.text('ID', 18, y + 6); doc.text('Nombre', 35, y + 6); doc.text('Precio', 120, y + 6); doc.text('Stock', 165, y + 6);
    y += 10;
    doc.setFont(undefined, 'normal');
    productos.forEach((p) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.text(String(p.id), 18, y); doc.text(String(p.nombre).substring(0, 35), 35, y);
      doc.text(`$${Number(p.precio).toFixed(2)}`, 120, y); doc.text(`${p.stock} unds`, 165, y);
      y += 8;
    });
    y += 10;
    if (y > 260) { doc.addPage(); y = 20; }
    doc.setFont(undefined, 'bold'); doc.setFontSize(14);
    doc.text('Directorio de Clientes Registrados', 14, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFillColor(226, 232, 240);
    doc.rect(14, y, 182, 8, 'F');
    doc.text('ID', 18, y + 6); doc.text('Nombre', 35, y + 6); doc.text('Correo', 95, y + 6); doc.text('Teléfono', 155, y + 6);
    y += 10;
    doc.setFont(undefined, 'normal');
    clientes.forEach((c) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.text(String(c.id), 18, y); doc.text(String(c.nombre).substring(0, 25), 35, y);
      doc.text(c.correo, 95, y); doc.text(c.telefono, 155, y);
      y += 8;
    });
    doc.save('Reporte_Innova_General.pdf');
  };

  // --- Consultas SQL equivalentes (documentadas y mostradas en pantalla) ---
  const SQL_PEDIDOS_SEMANA = `select codigo, cliente_nombre, estado, fecha
from pedidos
where fecha >= current_date - interval '7 days'
order by fecha desc;`;

  const SQL_INVENTARIO = `select id, nombre, descripcion, precio, stock,
       (precio * stock) as valor_total
from productos
order by nombre;`;

  const SQL_TECNICOS_DISPONIBLES = `select codigo, nombre, especialidad
from tecnicos
where disponible = true
order by nombre;`;

  const SQL_FACTURA = `select codigo, cliente_nombre, estado, fecha
from pedidos
where id = :id;`;

  // --- Reporte semanal de pedidos (PDF) ---
  const obtenerPedidosSemana = () => {
    const haceUnaSemana = new Date();
    haceUnaSemana.setDate(haceUnaSemana.getDate() - 7);
    return pedidos.filter((p) => new Date(p.fecha) >= haceUnaSemana);
  };

  const generarReportePedidosSemanal = () => {
    const { jsPDF } = window.jspdf || {};
    if (!jsPDF) { alert('La librería PDF aún se está cargando. Intenta de nuevo en unos segundos.'); return; }
    const pedidosSemana = obtenerPedidosSemana();
    const doc = new jsPDF();
    const fechaActual = new Date().toLocaleDateString();

    doc.setFillColor(10, 14, 23);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(17);
    doc.text('SISTEMA INNOVA - REPORTE SEMANAL DE PEDIDOS', 14, 20);
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(10);
    doc.text(`Rango: últimos 7 días  |  Emitido: ${fechaActual}`, 14, 42);
    doc.text(`Total de pedidos en el rango: ${pedidosSemana.length}`, 14, 48);

    let y = 60;
    doc.setFillColor(226, 232, 240);
    doc.rect(14, y, 182, 8, 'F');
    doc.setFont(undefined, 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Código', 18, y + 6); doc.text('Cliente', 55, y + 6); doc.text('Fecha', 130, y + 6); doc.text('Estado', 165, y + 6);
    y += 10;
    doc.setFont(undefined, 'normal');
    pedidosSemana.forEach((p) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.text(p.codigo, 18, y);
      doc.text(String(p.cliente_nombre).substring(0, 32), 55, y);
      doc.text(p.fecha, 130, y);
      doc.text(p.estado, 165, y);
      y += 8;
    });
    if (pedidosSemana.length === 0) {
      doc.text('No hay pedidos registrados en los últimos 7 días.', 18, y);
    }
    doc.save(`Reporte_Semanal_Pedidos_${fechaActual.replaceAll('/', '-')}.pdf`);
  };

  // --- Listado de inventario (XLS) ---
  const generarInventarioXLS = () => {
    const XLSX = window.XLSX;
    if (!XLSX) { alert('La librería de Excel aún se está cargando. Intenta de nuevo en unos segundos.'); return; }
    const filas = productos.map((p) => ({
      ID: p.id,
      Nombre: p.nombre,
      Descripcion: p.descripcion,
      Precio: Number(p.precio),
      Stock: p.stock,
      'Valor Total': Number(p.precio) * p.stock,
    }));
    const hoja = XLSX.utils.json_to_sheet(filas);
    hoja['!cols'] = [{ wch: 6 }, { wch: 25 }, { wch: 35 }, { wch: 10 }, { wch: 8 }, { wch: 14 }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Inventario');
    XLSX.writeFile(libro, 'Listado_Inventario_Innova.xlsx');
  };

  // --- Listado de técnicos disponibles (CSV) ---
  const generarTecnicosDisponiblesCSV = () => {
    const disponibles = tecnicos.filter((t) => t.disponible);
    const encabezado = ['Codigo', 'Nombre', 'Especialidad'];
    const filas = disponibles.map((t) => [t.codigo, t.nombre, t.especialidad]);
    const contenido = [encabezado, ...filas]
      .map((fila) => fila.map((campo) => `"${String(campo).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\ufeff' + contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'Tecnicos_Disponibles_Innova.csv';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  };

  // --- Factura individual por pedido (PDF) ---
  const generarFacturaPDF = (pedido) => {
    const { jsPDF } = window.jspdf || {};
    if (!jsPDF) { alert('La librería PDF aún se está cargando. Intenta de nuevo en unos segundos.'); return; }
    const doc = new jsPDF();
    const fechaActual = new Date().toLocaleDateString();

    doc.setFillColor(10, 14, 23);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('SISTEMA INNOVA - FACTURA', 14, 20);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(`Factura N°: ${pedido.codigo}`, 14, 46);
    doc.text(`Cliente: ${pedido.cliente_nombre}`, 14, 54);
    doc.text(`Fecha del pedido: ${pedido.fecha}`, 14, 62);
    doc.text(`Estado: ${pedido.estado}`, 14, 70);
    doc.text(`Emitida el: ${fechaActual}`, 14, 78);

    doc.setDrawColor(226, 232, 240);
    doc.line(14, 86, 196, 86);

    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text('Documento generado automáticamente por Sistema Innova.', 14, 280);

    doc.save(`Factura_${pedido.codigo}.pdf`);
  };

  // ============================== VISTAS ==============================

  const renderPanelDeControl = () => (
    <div className="panel-ejecutivo">
      <div className="header-title">
        <h1>Resumen Ejecutivo</h1>
        <p>Bienvenido al centro de mando de Sistema Innova</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon icon-cyan"><Users size={20} /></div>
          <div className="stat-info"><span>TOTAL CLIENTES</span><h3>{clientes.length}</h3><small className="stat-trend trend-up">Cartera activa</small></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon icon-violet"><Package size={20} /></div>
          <div className="stat-info"><span>PRODUCTOS ACTIVOS</span><h3>{productos.length}</h3><small className="stat-trend trend-neutral">En catálogo</small></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon icon-emerald"><DollarSign size={20} /></div>
          <div className="stat-info"><span>VALOR DE INVENTARIO</span><h3>${calcularIngresosTotales().toLocaleString('en-US', { minimumFractionDigits: 2 })}</h3><small className="stat-trend trend-up">Valorizado USD</small></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon icon-amber"><ShoppingCart size={20} /></div>
          <div className="stat-info"><span>PEDIDOS PENDIENTES</span><h3>{pedidosPendientes}</h3><small className="stat-trend trend-warning">Requiere atención</small></div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <h3>Top Productos de Mayor Valor</h3>
          <div style={{ width: '100%', height: 280, marginTop: '20px' }}>
            <ResponsiveContainer>
              <BarChart data={[...productos].sort((a, b) => b.precio - a.precio).slice(0, 4)} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <XAxis dataKey="nombre" tick={{ fontSize: 12, fill: '#94a3b8' }} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis tickFormatter={(v) => `$${v}`} tick={{ fill: '#94a3b8' }} />
                <RechartsTooltip formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Precio']} contentStyle={{ background: '#121826', border: '1px solid #1e293b', borderRadius: 8, color: '#e2e8f0' }} />
                <Bar dataKey="precio" fill="#00d9c0" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="chart-card">
          <h3>Distribución del Sistema</h3>
          <div style={{ width: '100%', height: 280, marginTop: '20px' }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={[{ name: 'Productos', value: productos.length }, { name: 'Clientes', value: clientes.length }, { name: 'Pedidos', value: pedidos.length }]} cx="50%" cy="50%" innerRadius={65} outerRadius={90} paddingAngle={5} dataKey="value">
                  <Cell fill="#00d9c0" /><Cell fill="#818cf8" /><Cell fill="#f59e0b" />
                </Pie>
                <RechartsTooltip contentStyle={{ background: '#121826', border: '1px solid #1e293b', borderRadius: 8, color: '#e2e8f0' }} />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );

  const renderClientes = () => (
    <div className="generic-view">
      <div className="view-header-actions">
        <div><h2>Directorio de Clientes ({clientes.length})</h2><p className="view-subtitle">Gestión completa de cartera de clientes</p></div>
        <button className="btn-action-primary" onClick={() => abrirModalCliente()}><Plus size={16} /> Agregar Cliente</button>
      </div>
      <table className="custom-table">
        <thead><tr><th>ID</th><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Dirección</th><th>Acciones</th></tr></thead>
        <tbody>
          {clientes.map((cliente) => (
            <tr key={cliente.id}>
              <td className="mono-id">{cliente.id}</td><td className="cell-strong">{cliente.nombre}</td>
              <td>{cliente.correo}</td><td>{cliente.telefono}</td><td>{cliente.direccion}</td>
              <td className="cell-actions">
                <button className="btn-icon-table" onClick={() => abrirModalCliente(cliente)}><Pencil size={15} /></button>
                <button className="btn-icon-table btn-icon-danger" onClick={() => eliminarCliente(cliente.id)}><Trash2 size={15} /></button>
              </td>
            </tr>
          ))}
          {clientes.length === 0 && <tr><td colSpan={6} className="empty-row">Sin clientes registrados todavía.</td></tr>}
        </tbody>
      </table>
      {modalClienteAbierto && (
        <div className="modal-overlay" onClick={() => setModalClienteAbierto(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{clienteEditando ? 'Editar Cliente' : 'Agregar Nuevo Cliente'}</h3>
              <button className="btn-icon-table" onClick={() => setModalClienteAbierto(false)}><X size={16} /></button>
            </div>
            <form onSubmit={guardarCliente}>
              <div className="form-group">
                <label>Nombre Completo</label>
                <input type="text" value={formCliente.nombre} onChange={(e) => setFormCliente({ ...formCliente, nombre: e.target.value })} />
                {erroresCliente.nombre && <span className="field-error">{erroresCliente.nombre}</span>}
              </div>
              <div className="form-group">
                <label>Correo Electrónico</label>
                <input type="email" value={formCliente.correo} onChange={(e) => setFormCliente({ ...formCliente, correo: e.target.value })} />
                {erroresCliente.correo && <span className="field-error">{erroresCliente.correo}</span>}
              </div>
              <div className="form-group">
                <label>Teléfono</label>
                <input type="text" value={formCliente.telefono} onChange={(e) => setFormCliente({ ...formCliente, telefono: e.target.value })} />
                {erroresCliente.telefono && <span className="field-error">{erroresCliente.telefono}</span>}
              </div>
              <div className="form-group">
                <label>Dirección</label>
                <input type="text" value={formCliente.direccion} onChange={(e) => setFormCliente({ ...formCliente, direccion: e.target.value })} />
                {erroresCliente.direccion && <span className="field-error">{erroresCliente.direccion}</span>}
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setModalClienteAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn-submit">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  const renderProductos = () => (
    <div className="generic-view">
      <div className="view-header-actions">
        <div><h2>Inventario de Productos ({productos.length})</h2><p className="view-subtitle">Control de stock y precios de artículos</p></div>
        <button className="btn-action-primary" onClick={() => abrirModalProducto()}><Plus size={16} /> Agregar Producto</button>
      </div>
      <table className="custom-table">
        <thead><tr><th>ID</th><th>Nombre</th><th>Descripción</th><th>Precio</th><th>Stock</th><th>Acciones</th></tr></thead>
        <tbody>
          {productos.map((producto) => (
            <tr key={producto.id}>
              <td className="mono-id">{producto.id}</td><td className="cell-strong">{producto.nombre}</td>
              <td>{producto.descripcion}</td><td className="cell-strong">${Number(producto.precio).toFixed(2)}</td>
              <td><span className="badge-status aprobado">{producto.stock} unds</span></td>
              <td className="cell-actions">
                <button className="btn-icon-table" onClick={() => abrirModalProducto(producto)}><Pencil size={15} /></button>
                <button className="btn-icon-table btn-icon-danger" onClick={() => eliminarProducto(producto.id)}><Trash2 size={15} /></button>
              </td>
            </tr>
          ))}
          {productos.length === 0 && <tr><td colSpan={6} className="empty-row">Sin productos registrados todavía.</td></tr>}
        </tbody>
      </table>
      {modalProductoAbierto && (
        <div className="modal-overlay" onClick={() => setModalProductoAbierto(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{productoEditando ? 'Editar Producto' : 'Agregar Nuevo Producto'}</h3>
              <button className="btn-icon-table" onClick={() => setModalProductoAbierto(false)}><X size={16} /></button>
            </div>
            <form onSubmit={guardarProducto}>
              <div className="form-group">
                <label>Nombre del Producto</label>
                <input type="text" value={formProducto.nombre} onChange={(e) => setFormProducto({ ...formProducto, nombre: e.target.value })} />
                {erroresProducto.nombre && <span className="field-error">{erroresProducto.nombre}</span>}
              </div>
              <div className="form-group">
                <label>Descripción</label>
                <input type="text" value={formProducto.descripcion} onChange={(e) => setFormProducto({ ...formProducto, descripcion: e.target.value })} />
                {erroresProducto.descripcion && <span className="field-error">{erroresProducto.descripcion}</span>}
              </div>
              <div className="form-group">
                <label>Precio ($)</label>
                <input type="number" step="0.01" min="0" value={formProducto.precio} onChange={(e) => setFormProducto({ ...formProducto, precio: e.target.value })} />
                {erroresProducto.precio && <span className="field-error">{erroresProducto.precio}</span>}
              </div>
              <div className="form-group">
                <label>Stock</label>
                <input type="number" min="0" step="1" value={formProducto.stock} onChange={(e) => setFormProducto({ ...formProducto, stock: e.target.value })} />
                {erroresProducto.stock && <span className="field-error">{erroresProducto.stock}</span>}
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setModalProductoAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn-submit">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  const renderReportes = () => (
    <div className="generic-view">
      <div className="view-header-actions">
        <div><h2>Módulo de Reportes Estadísticos</h2><p className="view-subtitle">Consultas ejecutadas contra la base de datos y exportadas en el formato requerido.</p></div>
      </div>

      <div className="reportes-grid">
        <div className="reporte-card">
          <h3>Reporte General del Sistema</h3>
          <p>Resumen ejecutivo con inventario y directorio de clientes.</p>
          <button onClick={generarReportePDF} className="btn-action-primary"><Download size={15} /> Exportar (.PDF)</button>
        </div>

        <div className="reporte-card">
          <h3>Reporte Semanal de Pedidos</h3>
          <p>Pedidos registrados en los últimos 7 días.</p>
          <button onClick={generarReportePedidosSemanal} className="btn-action-primary"><Download size={15} /> Exportar (.PDF)</button>
          <pre className="sql-block">{SQL_PEDIDOS_SEMANA}</pre>
        </div>

        <div className="reporte-card">
          <h3>Listado de Inventario</h3>
          <p>Todos los productos con precio, stock y valor total.</p>
          <button onClick={generarInventarioXLS} className="btn-action-primary"><Download size={15} /> Exportar (.XLS)</button>
          <pre className="sql-block">{SQL_INVENTARIO}</pre>
        </div>

        <div className="reporte-card">
          <h3>Técnicos Disponibles</h3>
          <p>Técnicos actualmente disponibles para asignación.</p>
          <button onClick={generarTecnicosDisponiblesCSV} className="btn-action-primary"><Download size={15} /> Exportar (.CSV)</button>
          <pre className="sql-block">{SQL_TECNICOS_DISPONIBLES}</pre>
        </div>

        <div className="reporte-card">
          <h3>Facturas por Pedido</h3>
          <p>Genera la factura individual de cualquier pedido desde la pestaña "Gestión de Pedidos".</p>
          <pre className="sql-block">{SQL_FACTURA}</pre>
        </div>
      </div>
    </div>
  );

  const renderPedidos = () => (
    <div className="generic-view">
      <div className="view-header-actions">
        <div><h2>Gestión de Pedidos</h2><p className="view-subtitle">Bandeja de entrada de órdenes recientes</p></div>
        <button className="btn-action-primary" onClick={() => setModalPedidoAbierto(true)}><Plus size={16} /> Nuevo Pedido</button>
      </div>
      <table className="custom-table">
        <thead><tr><th>ID Pedido</th><th>Cliente</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>
          {pedidos.map((pedido) => (
            <tr key={pedido.id}>
              <td className="mono-id accent-text">{pedido.codigo}</td>
              <td>{pedido.cliente_nombre}</td>
              <td>{pedido.fecha}</td>
              <td>
                <span className={`badge-status ${pedido.estado === 'Aprobado' ? 'aprobado' : pedido.estado === 'Completado' ? 'completado' : 'pendiente'}`}>
                  {pedido.estado}
                </span>
              </td>
              <td className="cell-actions">
                {pedido.estado === 'Pendiente' && (
                  <button className="btn-mini btn-mini-success" onClick={() => actualizarEstadoPedido(pedido.id, 'Aprobado')}><CheckCircle size={14} /> Aprobar</button>
                )}
                {pedido.estado === 'Aprobado' && (
                  <button className="btn-mini btn-mini-info" onClick={() => actualizarEstadoPedido(pedido.id, 'Completado')}>Finalizar</button>
                )}
                <button className="btn-mini btn-mini-muted" onClick={() => generarFacturaPDF(pedido)}><Download size={13} /> Factura</button>
              </td>
            </tr>
          ))}
          {pedidos.length === 0 && <tr><td colSpan={5} className="empty-row">No hay pedidos registrados.</td></tr>}
        </tbody>
      </table>
      {modalPedidoAbierto && (
        <div className="modal-overlay" onClick={() => setModalPedidoAbierto(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>Nuevo Pedido</h3><button className="btn-icon-table" onClick={() => setModalPedidoAbierto(false)}><X size={16} /></button></div>
            <form onSubmit={crearPedido}>
              <div className="form-group">
                <label>Nombre del Cliente</label>
                <input type="text" required minLength={2} value={formPedido.cliente_nombre} onChange={(e) => setFormPedido({ cliente_nombre: e.target.value })} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setModalPedidoAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn-submit">Crear Pedido</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  const renderTecnicos = () => (
    <div className="generic-view">
      <div className="view-header-actions">
        <div><h2>Asignación de Técnicos</h2><p className="view-subtitle">Personal de campo disponible para asignación</p></div>
        <button className="btn-action-primary" onClick={() => setModalTecnicoAbierto(true)}><Plus size={16} /> Nuevo Técnico</button>
      </div>
      <table className="custom-table">
        <thead><tr><th>ID Técnico</th><th>Nombre</th><th>Especialidad</th><th>Disponibilidad</th><th>Acciones</th></tr></thead>
        <tbody>
          {tecnicos.map((tecnico) => (
            <tr key={tecnico.id}>
              <td className="mono-id">{tecnico.codigo}</td>
              <td className="cell-strong">{tecnico.nombre}</td>
              <td>{tecnico.especialidad}</td>
              <td><span className={`estado-dot ${tecnico.disponible ? 'ok' : 'busy'}`}>● {tecnico.disponible ? 'Disponible' : 'Ocupado'}</span></td>
              <td className="cell-actions">
                <button className={`btn-mini ${tecnico.disponible ? 'btn-mini-primary' : 'btn-mini-muted'}`} onClick={() => alternarDisponibilidadTecnico(tecnico.id, tecnico.disponible)}>
                  {tecnico.disponible ? 'Asignar Tarea' : 'Liberar Técnico'}
                </button>
              </td>
            </tr>
          ))}
          {tecnicos.length === 0 && <tr><td colSpan={5} className="empty-row">No hay técnicos registrados.</td></tr>}
        </tbody>
      </table>
      {modalTecnicoAbierto && (
        <div className="modal-overlay" onClick={() => setModalTecnicoAbierto(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>Nuevo Técnico</h3><button className="btn-icon-table" onClick={() => setModalTecnicoAbierto(false)}><X size={16} /></button></div>
            <form onSubmit={crearTecnico}>
              <div className="form-group">
                <label>Nombre Completo</label>
                <input type="text" required minLength={3} value={formTecnico.nombre} onChange={(e) => setFormTecnico({ ...formTecnico, nombre: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Especialidad</label>
                <input type="text" required minLength={3} value={formTecnico.especialidad} onChange={(e) => setFormTecnico({ ...formTecnico, especialidad: e.target.value })} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setModalTecnicoAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn-submit">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  const renderUsuarios = () => (
    <div className="generic-view">
      <div className="view-header-actions">
        <div><h2>Gestión de Usuarios ({usuarios.length})</h2><p className="view-subtitle">Asigna quién tiene acceso de Administrador</p></div>
        <div className="search-box">
          <Search size={15} />
          <input type="text" placeholder="Buscar por nombre o correo…" value={busquedaUsuarios} onChange={(e) => setBusquedaUsuarios(e.target.value)} />
        </div>
      </div>
      <table className="custom-table">
        <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Registrado</th><th>Acciones</th></tr></thead>
        <tbody>
          {usuariosFiltrados.map((u) => (
            <tr key={u.id}>
              <td className="cell-strong">{u.nombre || '—'}</td>
              <td>{u.email}</td>
              <td><span className={`badge-status ${u.rol === 'admin' ? 'completado' : 'pendiente'}`}>{u.rol === 'admin' ? 'Administrador' : 'Básico'}</span></td>
              <td>{new Date(u.created_at).toLocaleDateString()}</td>
              <td className="cell-actions">
                {u.id === perfil.id ? (
                  <span className="you-tag">Tú</span>
                ) : u.rol === 'admin' ? (
                  <button className="btn-mini btn-mini-muted" onClick={() => cambiarRolUsuario(u.id, 'basico')}>Quitar admin</button>
                ) : (
                  <button className="btn-mini btn-mini-primary" onClick={() => cambiarRolUsuario(u.id, 'admin')}><ShieldCheck size={14} /> Hacer admin</button>
                )}
              </td>
            </tr>
          ))}
          {usuariosFiltrados.length === 0 && <tr><td colSpan={5} className="empty-row">No se encontraron usuarios.</td></tr>}
        </tbody>
      </table>
    </div>
  );

  const navItems = NAV_ITEMS[userRole] || [];
  const renderMap = {
    panel: renderPanelDeControl, clientes: renderClientes, productos: renderProductos,
    reportes: renderReportes, pedidos: renderPedidos, tecnicos: renderTecnicos, usuarios: renderUsuarios,
  };

  return (
    <div className="dashboard-container">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="logo-area">
            <span className="logo-icon"><Rocket size={20} /></span>
            <h1 className="logo-text">INNOVA</h1>
          </div>

          <nav className="nav-menu">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setSeccionActiva(id)} className={`nav-btn ${seccionActiva === id ? 'active' : ''}`}>
                <Icon size={17} /> {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="user-info">
            <p>{userRole === 'admin' ? 'Administrador' : 'Usuario Básico'}</p>
            <span className="user-status">{userEmail}</span>
          </div>
          <button onClick={onSalir} className="btn-logout"><LogOut size={15} /> Cerrar Sesión</button>
        </div>
      </aside>

      <main className="main-content">
        {cargando ? (
          <div className="content-loading"><div className="loading-spinner" /></div>
        ) : (
          renderMap[seccionActiva] ? renderMap[seccionActiva]() : null
        )}
      </main>
    </div>
  );
}
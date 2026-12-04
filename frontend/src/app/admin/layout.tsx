'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAdminStore, AdminTheme } from '@/store/useAdminStore';
import Link from 'next/link';
import { 
  LayoutDashboard, Gamepad2, Users, ShieldCheck, 
  RotateCcw, LogOut, Layers, Search, Palette, Check, ChevronDown, FileText,
  Sun, Moon, X, Mic, ImageIcon, Server, Globe, Bot, ExternalLink
} from 'lucide-react';
import styles from './layout.module.css';
import CustomDialogModal, { DialogState } from '@/components/CustomDialogModal';
import { getBackendUrl } from '@/lib/utils';

const THEME_OPTIONS: { id: AdminTheme; label: string; bg: string; accent: string; dotColor: string }[] = [
  { id: 'default', label: 'Dark', bg: '#0c0d14', accent: '#14b8a6', dotColor: '#0f172a' },
  { id: 'cyberwhite', label: 'White', bg: '#f0f4f9', accent: '#14b8a6', dotColor: '#ffffff' },
  // { id: 'creamy', label: 'Creamy White', bg: '#f5f2eb', accent: '#d97706', dotColor: '#f5f2eb' },
  // { id: 'forest', label: 'Forest Green', bg: '#06120c', accent: '#10b981', dotColor: '#10b981' },
  // { id: 'ocean', label: 'Ocean Blue', bg: '#071124', accent: '#0284c7', dotColor: '#0284c7' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { admin, token, logout, globalSearchQuery, setGlobalSearchQuery, theme, setTheme } = useAdminStore();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [flushing, setFlushing] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);
  const [dialogState, setDialogState] = useState<DialogState>({ isOpen: false });

  const backendUrl = getBackendUrl();
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [recognition, setRecognition] = useState<any>(null);
  const feedbackTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = 'en-US';

        rec.onstart = () => {
          setIsListening(true);
          setVoiceFeedback('Listening... Speak now 🎙️');
        };

        rec.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          if (transcript) {
            setGlobalSearchQuery(transcript);
            setVoiceFeedback(`Search: "${transcript}"`);
            if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
            feedbackTimeoutRef.current = setTimeout(() => {
              setVoiceFeedback(null);
            }, 4000);
          }
        };

        rec.onerror = () => {
          setIsListening(false);
          setVoiceFeedback('Voice search failed');
          setTimeout(() => setVoiceFeedback(null), 3000);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        setRecognition(rec);
      }
    }
  }, [setGlobalSearchQuery]);

  const startVoiceSearch = () => {
    if (!recognition) {
      alert('Speech recognition is not supported in this browser. Please try Chrome, Edge, or Safari.');
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      try {
        recognition.start();
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Isolate Admin panel from portal light-theme pollution
  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.documentElement.classList.remove('light-theme');
      document.body.classList.remove('light-theme');
      document.documentElement.setAttribute('data-admin-active', 'true');
      document.body.setAttribute('data-admin-active', 'true');
    }

    return () => {
      if (typeof window !== 'undefined') {
        document.documentElement.removeAttribute('data-admin-active');
        document.body.removeAttribute('data-admin-active');
      }
    };
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (pathname === '/admin/login') return;

    if (!token) {
      router.push('/admin/login');
      return;
    }

    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1]));
        if (payload.exp && payload.exp * 1000 < Date.now()) {
          logout();
          router.push('/admin/login?expired=1');
          return;
        }
      }
    } catch (e) {
      logout();
      router.push('/admin/login');
    }
  }, [mounted, token, pathname, router, logout]);

  const handleFlushCache = async () => {
    if (!token) return;
    setFlushing(true);
    try {
      const res = await fetch(`${backendUrl}/api/admin/cache/flush`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        setDialogState({
          isOpen: true,
          type: 'success',
          title: 'Cache Flushed',
          message: 'Redis cache database flushed successfully!'
        });
      } else {
        const err = await res.json();
        setDialogState({
          isOpen: true,
          type: 'danger',
          title: 'Flush Failed',
          message: err.error || 'Failed to flush Redis cache'
        });
      }
    } catch (err) {
      console.error(err);
      setDialogState({
        isOpen: true,
        type: 'danger',
        title: 'Connection Error',
        message: 'Failed to connect to backend.'
      });
    } finally {
      setFlushing(false);
    }
  };

  const isSuperAdmin = admin?.role === 'SUPER_ADMIN';
  const userPermissions = admin?.permissions || ['games', 'categories', 'users', 'content', 'blogs', 'media', 'server'];
  const hasPermission = (module: string) => isSuperAdmin || userPermissions.includes(module);
  const currentThemeObj = THEME_OPTIONS.find(t => t.id === (theme || 'default')) || THEME_OPTIONS[0];

  // Route permission protection for sub-admins
  useEffect(() => {
    if (!mounted || !token || pathname === '/admin/login') return;

    if (isSuperAdmin) return;

    let requiredPerm: string | null = null;
    if (pathname.startsWith('/admin/games')) requiredPerm = 'games';
    else if (pathname.startsWith('/admin/categories')) requiredPerm = 'categories';
    else if (pathname.startsWith('/admin/users')) requiredPerm = 'users';
    else if (pathname.startsWith('/admin/content')) requiredPerm = 'content';
    else if (pathname.startsWith('/admin/blogs')) requiredPerm = 'blogs';
    else if (pathname.startsWith('/admin/media')) requiredPerm = 'media';
    else if (pathname.startsWith('/admin/server')) requiredPerm = 'server';
    else if (pathname.startsWith('/admin/admins')) requiredPerm = 'admins';

    if (requiredPerm && (requiredPerm === 'admins' || !userPermissions.includes(requiredPerm))) {
      const order = ['games', 'categories', 'users', 'content', 'blogs', 'media', 'server'];
      const firstAllowed = order.find(p => userPermissions.includes(p));
      if (firstAllowed) {
        router.replace(`/admin/${firstAllowed}`);
      } else {
        router.replace('/admin/login');
      }
    }
  }, [mounted, token, pathname, isSuperAdmin, userPermissions, router]);

  const handleLogout = () => {
    logout();
    router.push('/admin/login');
  };

  if (!mounted) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', background: '#06080e' }}>
        Loading Admin Interface...
      </div>
    );
  }

  // Render children directly on login page or if not logged in
  if (pathname === '/admin/login' || !token) {
    return <>{children}</>;
  }

  return (
    <div className={styles.adminContainer} data-admin-theme={theme || 'default'}>
      {/* Left Sidebar */}
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.logoArea} title="Gamesato">
          <img 
            src="/logo-full.png" 
            alt="Gamesato" 
            className={styles.logoImg}
            onError={(e) => { e.currentTarget.src = '/logo-full.webp'; }}
          />
        </Link>

        <nav className={styles.menu}>
          {hasPermission('games') && (
            <Link 
              href="/admin/games" 
              className={`${styles.menuItem} ${pathname === '/admin/games' ? styles.activeItem : ''}`}
            >
              <Gamepad2 size={18} className={styles.menuLucideIcon} />
              <span>Game Management</span>
            </Link>
          )}

          {hasPermission('categories') && (
            <Link 
              href="/admin/categories" 
              className={`${styles.menuItem} ${pathname === '/admin/categories' ? styles.activeItem : ''}`}
            >
              <Layers size={18} className={styles.menuLucideIcon} />
              <span>Category Management</span>
            </Link>
          )}

          {hasPermission('users') && (
            <Link 
              href="/admin/users" 
              className={`${styles.menuItem} ${pathname === '/admin/users' ? styles.activeItem : ''}`}
            >
              <Users size={18} className={styles.menuLucideIcon} />
              <span>User Management</span>
            </Link>
          )}

          {hasPermission('content') && (
            <Link 
              href="/admin/content" 
              className={`${styles.menuItem} ${pathname === '/admin/content' ? styles.activeItem : ''}`}
            >
              <FileText size={18} className={styles.menuLucideIcon} />
              <span>Content Management</span>
            </Link>
          )}

          {hasPermission('blogs') && (
            <Link 
              href="/admin/blogs" 
              className={`${styles.menuItem} ${pathname.startsWith('/admin/blogs') ? styles.activeItem : ''}`}
            >
              <FileText size={18} className={styles.menuLucideIcon} />
              <span>Blog Management</span>
            </Link>
          )}

          {hasPermission('media') && (
            <Link 
              href="/admin/media" 
              className={`${styles.menuItem} ${pathname.startsWith('/admin/media') ? styles.activeItem : ''}`}
            >
              <ImageIcon size={18} className={styles.menuLucideIcon} />
              <span>Media Library</span>
            </Link>
          )}

          {hasPermission('server') && (
            <Link 
              href="/admin/server" 
              className={`${styles.menuItem} ${pathname.startsWith('/admin/server') ? styles.activeItem : ''}`}
            >
              <Server size={18} className={styles.menuLucideIcon} />
              <span>Server Details</span>
            </Link>
          )}

          {isSuperAdmin && (
            <Link 
              href="/admin/admins" 
              className={`${styles.menuItem} ${pathname.startsWith('/admin/admins') ? styles.activeItem : ''}`}
            >
              <ShieldCheck size={18} className={styles.menuLucideIcon} />
              <span>Admin Management</span>
            </Link>
          )}
        </nav>

        <div className={styles.sidebarFooter}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '8px', width: '100%', boxSizing: 'border-box' }}>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.actionBtn}
              style={{
                justifyContent: 'center',
                padding: '0.55rem 0.35rem',
                gap: '4px',
                minWidth: 0,
                boxSizing: 'border-box',
                fontSize: '0.76rem',
                color: '#2dd4bf',
                borderColor: 'rgba(20, 184, 166, 0.3)',
                background: 'rgba(20, 184, 166, 0.06)',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
              title="Open /sitemap.xml in new tab"
            >
              <Globe size={13} style={{ flexShrink: 0 }} />
              <span>Sitemap</span>
              <ExternalLink size={11} style={{ flexShrink: 0 }} />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.actionBtn}
              style={{
                justifyContent: 'center',
                padding: '0.55rem 0.35rem',
                gap: '4px',
                minWidth: 0,
                boxSizing: 'border-box',
                fontSize: '0.76rem',
                color: '#38bdf8',
                borderColor: 'rgba(56, 189, 248, 0.3)',
                background: 'rgba(56, 189, 248, 0.06)',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
              title="Open /robots.txt in new tab"
            >
              <Bot size={13} style={{ flexShrink: 0 }} />
              <span>Robots</span>
              <ExternalLink size={11} style={{ flexShrink: 0 }} />
            </a>
          </div>

          <button 
            onClick={handleFlushCache} 
            disabled={flushing}
            className={`${styles.actionBtn} ${styles.flushBtn}`}
          >
            <RotateCcw size={16} />
            <span>{flushing ? 'Flushing...' : 'Flush Redis Cache'}</span>
          </button>
          
          <button 
            onClick={handleLogout} 
            className={`${styles.actionBtn} ${styles.logoutBtn}`}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        {/* Top Header */}
        <header className={styles.topHeader}>
          <div className={styles.headerSearch}>
            <Search size={16} className={styles.headerSearchIcon} />
            <input 
              type="text" 
              placeholder={voiceFeedback ? voiceFeedback : isListening ? "Listening... Speak now 🎙️" : "Search..."} 
              className={styles.headerSearchInput} 
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              suppressHydrationWarning
            />
            {globalSearchQuery && (
              <button
                type="button"
                onClick={() => setGlobalSearchQuery('')}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--adm-text-secondary, #94a3b8)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '4px',
                  marginRight: '2px',
                  borderRadius: '50%',
                  transition: 'color 0.2s ease',
                }}
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={startVoiceSearch}
              style={{
                background: 'transparent',
                border: 'none',
                color: isListening ? '#14b8a6' : 'var(--adm-text-secondary, #94a3b8)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '4px',
                borderRadius: '50%',
                transition: 'color 0.2s ease',
              }}
              title={isListening ? "Listening..." : "Voice Search"}
            >
              <Mic size={16} />
            </button>
          </div>
          <div className={styles.headerRight}>
            {/* Theme Toggle Button hidden until enabled by management */}
            {/* <button
              type="button"
              className={`${styles.themeToggleSlider} ${theme === 'cyberwhite' ? styles.themeToggleLight : styles.themeToggleDark}`}
              onClick={() => setTheme(theme === 'cyberwhite' ? 'default' : 'cyberwhite')}
              aria-label="Toggle Theme"
              title={`Switch to ${theme === 'cyberwhite' ? 'Dark' : 'Light'} mode`}
            >
              <span className={styles.themeKnob}>
                {theme === 'cyberwhite' ? <Sun size={14} /> : <Moon size={14} />}
              </span>
              <span className={styles.themeLabelText}>
                {theme === 'cyberwhite' ? 'Light' : 'Dark'}
              </span>
            </button> */}

            <div className={styles.profileCircle}>
              {admin?.name ? admin.name.substring(0, 2).toUpperCase() : (admin?.email ? admin.email.substring(0, 2).toUpperCase() : 'AD')}
            </div>
          </div>
        </header>

        <div className={styles.pageContentWrapper}>
          {children}
        </div>
      </main>
      <CustomDialogModal {...dialogState} onClose={() => setDialogState({ isOpen: false })} />
    </div>
  );
}

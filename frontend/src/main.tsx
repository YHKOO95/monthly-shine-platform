import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowUp,
  ArrowDown,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  LockKeyhole,
  LogOut,
  Menu,
  Plus,
  Search,
  Trash2,
  X,
  BookOpen,
  LoaderCircle,
  Copy,
  Sparkles,
  Link2,
  Save,
  Eye,
  GripVertical,
} from "lucide-react";
import {
  api,
  ApiError,
  demoMode,
  hasToken,
  type Card,
  type Issue,
  type IssueInput,
} from "./api";
import "./styles.css";

const months = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];
const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "문제가 발생했어요. 다시 시도해 주세요.";
function Star({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 80 80"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="m40 0 7 30 18-15-15 18 30 7-30 7 15 18-18-15-7 30-7-30-18 15 15-18L0 40l30-7-15-18 18 15z" />
    </svg>
  );
}
function App() {
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    setMenu(false);
    if (location.hash) {
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);
  return (
    <>
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <header className="site-header">
        <div className="nav-wrap">
          <Link className="brand" to="/" aria-label="월간샤인 홈">
            <img src="/logo.png" alt="SHINE" />
            <span>
              MONTHLY
              <br />
              MAGAZINE
            </span>
          </Link>
          <nav aria-label="주 메뉴" className={menu ? "nav open" : "nav"}>
            <NavLink to="/" end>
              월간샤인
            </NavLink>
            <Link to="/#about" onClick={() => setMenu(false)}>
              샤인 이야기
            </Link>
            <Link to="/admin" className="admin-nav">
              <LockKeyhole size={14} /> 관리자
            </Link>
          </nav>
          <button
            className="icon-button mobile-menu"
            aria-label={menu ? "메뉴 닫기" : "메뉴 열기"}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {demoMode && (
        <div className="demo-banner">
          샘플 미리보기 · 실제 발행본은 관리자에서 등록해 주세요. 관리자 기능은
          연결된 백엔드가 필요해요.
        </div>
      )}
      <main id="main">
        <Routes>
          <Route path="/" element={<Gallery />} />
          <Route path="/issues/:id" element={<Reader />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/new" element={<Editor />} />
          <Route path="/admin/:id" element={<Editor />} />
          <Route
            path="*"
            element={<Status title="페이지를 찾을 수 없어요." />}
          />
        </Routes>
      </main>
      <footer className="site-footer">
        <div>
          <Link to="/" className="footer-brand">
            monthly shine
            <Star />
          </Link>
          <p>온누리교회 여호수아 공동체 샤인그룹</p>
        </div>
        <div className="footer-right">
          <p>하나님 나라 빛을 발하는 샤인</p>
          <span>© {new Date().getFullYear()} SHINE. All glory to God.</span>
        </div>
      </footer>
    </>
  );
}
function Status({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="status">
      <Star />
      <h2>{title}</h2>
      {children || (
        <Link className="button" to="/">
          월간샤인으로 돌아가기
        </Link>
      )}
    </div>
  );
}
function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" />
      <span>이야기를 불러오고 있어요.</span>
    </div>
  );
}
function Gallery() {
  const [issues, setIssues] = useState<Issue[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [year, setYear] = useState("all"),
    [query, setQuery] = useState("");
  const load = () => {
    setLoading(true);
    setError("");
    api
      .issues()
      .then(setIssues)
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useEffect(() => {
    document.title = "월간샤인 · Monthly Shine";
  }, []);
  const latest = issues[0];
  const filtered = issues.filter(
    (i) =>
      (year === "all" || String(i.year) === year) &&
      `${i.title} ${i.description} ${i.year} ${i.month}월`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <section className="hero page-width">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="tiny-star">✳</span> OUR COMMUNITY, OUR STORIES
          </span>
          <h1>
            우리의 매월이
            <br />
            <span>빛나는 이야기.</span>
          </h1>
          <p className="hero-description">
            함께 예배하고, 함께 웃고, 함께 자라는 우리.
            <br />
            샤인의 소중한 순간들을 한 장 한 장 담았어요.
          </p>
          <a href="#archive" className="button dark">
            <BookOpen size={18} /> 월간샤인 모아보기
          </a>
          <div className="hero-note">
            <span className="short-line" />
            하나님 나라 빛을 발하는 샤인
          </div>
        </div>
        <div className="hero-visual">
          <div className="visual-top">
            <span>THE MONTHLY EDITION</span>
            <Star />
          </div>
          {latest ? (
            <Link
              to={`/issues/${latest.id}`}
              className="featured-cover"
              aria-label={`${latest.title} 읽기`}
            >
              <img
                src={latest.cards[0]?.imageUrl}
                alt={latest.cards[0]?.alt || latest.title}
              />
              <span className="cover-sticker">
                함께여서
                <br />
                <b>더 빛나는</b>
              </span>
            </Link>
          ) : (
            <div className="empty-cover">
              <Star />
              <span>
                우리의 첫 이야기를
                <br />
                기다리고 있어요.
              </span>
            </div>
          )}
          <div className="visual-bottom">
            <span>
              {latest
                ? `${months[latest.month - 1]} ${latest.year}`
                : "MONTHLY SHINE"}
            </span>
            <span>
              {latest
                ? `${String(latest.cards.length).padStart(2, "0")} PAGES OF US`
                : "MADE WITH LOVE"}
            </span>
          </div>
        </div>
      </section>
      <div className="marquee" aria-hidden="true">
        <span>LET YOUR LIGHT SHINE</span>
        <Star />
        <span>우리의 이야기가 빛이 되도록</span>
        <Star />
        <span>LET YOUR LIGHT SHINE</span>
        <Star />
      </div>
      <section id="archive" className="archive page-width">
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE ARCHIVE</span>
            <h2>
              차곡차곡, 월간샤인<span className="count">{issues.length}</span>
            </h2>
          </div>
          <p>한 달의 기록이 모여, 우리의 이야기가 됩니다.</p>
        </div>
        <div className="archive-toolbar">
          <div className="year-tabs" aria-label="발행 연도">
            <button
              className={year === "all" ? "selected" : ""}
              onClick={() => setYear("all")}
            >
              전체
            </button>
            {[...new Set(issues.map((i) => i.year))].map((y) => (
              <button
                key={y}
                className={year === String(y) ? "selected" : ""}
                onClick={() => setYear(String(y))}
              >
                {y}
              </button>
            ))}
          </div>
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              aria-label="매거진 검색"
              placeholder="어떤 이야기를 찾으세요?"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="inline-status" role="alert">
            <p>{error}</p>
            <button className="button outline" onClick={load}>
              다시 불러오기
            </button>
          </div>
        ) : filtered.length ? (
          <div className="issue-grid">
            {filtered.map((issue, index) => (
              <Link
                className="issue-card"
                to={`/issues/${issue.id}`}
                key={issue.id}
              >
                <div className="issue-cover">
                  <img
                    loading="lazy"
                    src={issue.cards[0]?.imageUrl}
                    alt={issue.cards[0]?.alt || issue.title}
                  />
                  {index === 0 && issue.id === latest?.id && (
                    <span className="badge">LATEST ISSUE</span>
                  )}
                  <span className="read-overlay">
                    <BookOpen size={20} /> 매거진 읽기
                  </span>
                </div>
                <div className="issue-meta">
                  <span>
                    {issue.year}.{String(issue.month).padStart(2, "0")}
                  </span>
                  <span>{issue.cards.length}장의 이야기</span>
                </div>
                <h3>{issue.title}</h3>
                <p>{issue.description}</p>
              </Link>
            ))}
            <div className="archive-message">
              <Star />
              <h3>
                매월, 새로운 빛을
                <br />
                발견하는 시간.
              </h3>
              <p>
                우리의 평범한 날들이 모여
                <br />
                샤인만의 특별한 이야기가 됩니다.
              </p>
              <span>MORE STORIES TO COME</span>
            </div>
          </div>
        ) : (
          <div className="inline-status">
            <BookOpen />
            <h3>
              {issues.length
                ? "찾으시는 이야기가 없어요."
                : "곧 첫 번째 이야기가 찾아옵니다."}
            </h3>
            <p>
              {issues.length
                ? "다른 검색어나 연도를 선택해 주세요."
                : "샤인의 새로운 월간 매거진을 기대해 주세요."}
            </p>
            {issues.length > 0 && (
              <button
                className="button outline"
                onClick={() => {
                  setQuery("");
                  setYear("all");
                }}
              >
                전체 보기
              </button>
            )}
          </div>
        )}
      </section>
      <section id="about" className="about-band">
        <div className="page-width about-content">
          <Star />
          <div>
            <span className="eyebrow">WE ARE SHINE</span>
            <h2>함께여서, 더 빛나는 우리.</h2>
            <p>
              월간샤인은 온누리교회 여호수아 공동체 샤인그룹의 월간
              매거진입니다.
              <br />
              믿음 안에서 나누는 소식과 기도, 그리고 우리의 일상을 기록합니다.
            </p>
          </div>
          <span className="about-signature">
            Let your
            <br />
            <em>light shine.</em>
          </span>
        </div>
      </section>
    </>
  );
}
function Reader() {
  const { id = "" } = useParams();
  const [issue, setIssue] = useState<Issue>(),
    [index, setIndex] = useState(0),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const currentPage = useRef(0);
  useEffect(() => {
    currentPage.current = index;
  }, [index]);
  useEffect(() => {
    const el = track.current;
    if (!el || !issue) return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        el.scrollTo({ left: currentPage.current * width, behavior: "instant" });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [issue]);
  useEffect(() => {
    setIssue(undefined);
    setError("");
    setIndex(0);
    api
      .issue(id)
      .then(setIssue)
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useEffect(() => {
    if (issue) document.title = `${issue.title} · 월간샤인`;
  }, [issue]);
  const go = (n: number) => {
    if (!track.current || !issue) return;
    const page = Math.max(0, Math.min(n, issue.cards.length - 1));
    track.current.scrollTo({
      left: page * track.current.clientWidth,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  if (error) return <Status title={error} />;
  if (!issue) return <Loading />;
  const card = issue.cards[index];
  return (
    <div className="reader page-width">
      <div className="reader-top">
        <Link className="text-link" to="/#archive">
          <ChevronLeft size={17} /> 전체 매거진
        </Link>
        <button
          className="text-link"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
              window.prompt("주소를 복사해 주세요.", window.location.href);
            }
          }}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "주소를 복사했어요" : "공유하기"}
        </button>
      </div>
      <div className="reader-layout">
        <div className="reader-main">
          <div className="carousel-frame">
            <div
              className="carousel"
              ref={track}
              role="region"
              aria-roledescription="캐로셀"
              aria-label={issue.title}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  go(index + (e.key === "ArrowRight" ? 1 : -1));
                }
              }}
              onScroll={() => {
                const el = track.current;
                if (el?.clientWidth)
                  setIndex(
                    Math.max(
                      0,
                      Math.min(
                        issue.cards.length - 1,
                        Math.round(el.scrollLeft / el.clientWidth),
                      ),
                    ),
                  );
              }}
            >
              {issue.cards.map((c, n) => (
                <div
                  className="slide"
                  key={c.id || n}
                  role="group"
                  aria-roledescription="슬라이드"
                  aria-label={`${n + 1} / ${issue.cards.length}`}
                >
                  <img
                    src={c.imageUrl}
                    alt={c.alt || `${issue.title} ${n + 1}페이지`}
                    loading={n ? "lazy" : "eager"}
                  />
                </div>
              ))}
            </div>
            <button
              className="carousel-arrow previous"
              aria-label="이전 페이지"
              disabled={index === 0}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="carousel-arrow next"
              aria-label="다음 페이지"
              disabled={index >= issue.cards.length - 1}
              onClick={() => go(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="carousel-controls">
            <span className="page-counter" aria-live="polite">
              <b>{String(index + 1).padStart(2, "0")}</b> /{" "}
              {String(issue.cards.length).padStart(2, "0")}
            </span>
            <div className="dots">
              {issue.cards.map((_, n) => (
                <button
                  key={n}
                  className={index === n ? "active" : ""}
                  aria-label={`${n + 1}페이지로 이동`}
                  aria-current={index === n ? "true" : undefined}
                  onClick={() => go(n)}
                />
              ))}
            </div>
            <span className="swipe-hint">옆으로 넘겨보세요</span>
          </div>
          <div className="card-note" key={index}>
            <span className="eyebrow">
              PAGE {String(index + 1).padStart(2, "0")}
            </span>
            <h2>{card?.alt || "이 페이지의 이야기"}</h2>
            {card?.description && (
              <p className="preserve-lines">{card.description}</p>
            )}
            {card?.links.map((link, n) => (
              <a
                key={n}
                className="button link-button"
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {link.label}
                <ExternalLink size={16} />
              </a>
            ))}
          </div>
        </div>
        <aside className="reader-info">
          <span className="eyebrow">
            {months[issue.month - 1]} {issue.year}
          </span>
          <h1>{issue.title}</h1>
          <div className="reader-divider" />
          <p className="preserve-lines">{issue.description}</p>
          <div className="reader-sign">
            <Star />
            <span>하나님 나라 빛을 발하는 샤인</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
function Login({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="login-wrap">
      <form
        className="login-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api.login(password);
            setPassword("");
            onLogin();
          } catch (err) {
            setError(errorText(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="login-icon">
          <LockKeyhole />
        </div>
        <span className="eyebrow">SHINE EDITORIAL</span>
        <h1>이야기를 만드는 곳</h1>
        <p>관리자 비밀번호를 입력해 주세요.</p>
        <label>
          관리자 비밀번호
          <input
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            maxLength={200}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button dark full" disabled={busy}>
          {busy ? (
            <LoaderCircle className="spin" size={18} />
          ) : (
            <LockKeyhole size={17} />
          )}{" "}
          {busy ? "확인하고 있어요" : "관리자 로그인"}
        </button>
        <Link className="text-link" to="/">
          월간샤인으로 돌아가기
        </Link>
      </form>
    </div>
  );
}
function ConfirmDialog({
  children,
  onCancel,
  busy,
}: {
  children: React.ReactNode;
  onCancel: () => void;
  busy: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="modal"
      role="alertdialog"
      aria-labelledby="delete-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      {children}
    </dialog>
  );
}
function Admin() {
  const [authenticated, setAuthenticated] = useState(hasToken()),
    [issues, setIssues] = useState<Issue[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [deleting, setDeleting] = useState<Issue>(),
    [busy, setBusy] = useState(false);
  const load = () => {
    setLoading(true);
    setError("");
    api
      .issues(true)
      .then(setIssues)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) setAuthenticated(false);
        else setError(errorText(e));
      })
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    if (authenticated) load();
  }, [authenticated]);
  if (!authenticated) return <Login onLogin={() => setAuthenticated(true)} />;
  return (
    <div className="admin-page page-width">
      <div className="admin-heading">
        <div>
          <span className="eyebrow">SHINE EDITORIAL</span>
          <h1>매거진 관리</h1>
          <p>샤인의 새로운 한 달을 기록해 보세요.</p>
        </div>
        <div className="action-row">
          <button
            className="text-link"
            onClick={async () => {
              try {
                await api.logout();
              } finally {
                setAuthenticated(false);
              }
            }}
          >
            <LogOut size={16} /> 로그아웃
          </button>
          <Link className="button dark" to="/admin/new">
            <Plus size={18} /> 새 매거진
          </Link>
        </div>
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
          <button onClick={load}>다시 시도</button>
        </div>
      )}
      {loading ? (
        <Loading />
      ) : issues.length ? (
        <div className="admin-list">
          {issues.map((issue) => (
            <article className="admin-issue" key={issue.id}>
              {issue.cards[0] ? (
                <img src={issue.cards[0].imageUrl} alt="" />
              ) : (
                <div className="admin-no-image">
                  <BookOpen />
                </div>
              )}
              <div className="admin-issue-info">
                <span
                  className={`status-badge ${issue.published ? "published" : ""}`}
                >
                  {issue.published ? "공개 중" : "임시저장"}
                </span>
                <h2>{issue.title}</h2>
                <p>
                  {issue.year}년 {issue.month}월 · {issue.cards.length}페이지
                </p>
              </div>
              <div className="action-row">
                {issue.published && (
                  <Link
                    className="icon-button"
                    aria-label={`${issue.title} 보기`}
                    to={`/issues/${issue.id}`}
                  >
                    <Eye size={19} />
                  </Link>
                )}
                <Link
                  className="button outline small"
                  to={`/admin/${issue.id}`}
                >
                  수정
                </Link>
                <button
                  className="icon-button danger"
                  aria-label={`${issue.title} 삭제`}
                  onClick={() => setDeleting(issue)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !error && (
          <div className="inline-status">
            <BookOpen />
            <h2>첫 번째 이야기를 시작해 볼까요?</h2>
            <Link className="button dark" to="/admin/new">
              <Plus size={17} /> 새 매거진 만들기
            </Link>
          </div>
        )
      )}
      {deleting && (
        <ConfirmDialog onCancel={() => setDeleting(undefined)} busy={busy}>
          <Trash2 className="danger" />
          <h2 id="delete-title">매거진을 삭제할까요?</h2>
          <p>
            ‘{deleting.title}’이 삭제됩니다.
            <br />
            삭제한 매거진은 되돌릴 수 없어요.
          </p>
          <div className="action-row">
            <button
              autoFocus
              className="button outline"
              disabled={busy}
              onClick={() => setDeleting(undefined)}
            >
              취소
            </button>
            <button
              className="button danger-button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.delete(deleting.id);
                  setDeleting(undefined);
                  load();
                } catch (e) {
                  setError(errorText(e));
                  setDeleting(undefined);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "삭제 중" : "삭제하기"}
            </button>
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
const emptyIssue = (): IssueInput => ({
  title: "",
  year: new Date().getFullYear(),
  month: new Date().getMonth() + 1,
  description: "",
  published: false,
  cards: [],
});
function Editor() {
  const { id } = useParams(),
    navigate = useNavigate();
  const [authenticated, setAuthenticated] = useState(hasToken()),
    [form, setForm] = useState<IssueInput>(emptyIssue),
    [loading, setLoading] = useState(Boolean(id)),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [notice, setNotice] = useState(""),
    [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!authenticated || !id) return;
    setLoading(true);
    api
      .issue(id, true)
      .then((issue) => {
        setForm(issue);
        setDirty(false);
      })
      .catch((e) => {
        setError(errorText(e));
        if (e instanceof ApiError && e.status === 401) setAuthenticated(false);
      })
      .finally(() => setLoading(false));
  }, [id, authenticated]);
  useEffect(() => {
    if (!dirty) return;
    const listener = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [dirty]);
  const update = (patch: Partial<IssueInput>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const updateCard = (index: number, patch: Partial<Card>) =>
    update({
      cards: form.cards.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    });
  const move = (index: number, step: number) => {
    const cards = [...form.cards];
    [cards[index], cards[index + step]] = [cards[index + step], cards[index]];
    update({ cards });
  };
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].sort((a, b) =>
      a.name.localeCompare(b.name, "ko", { numeric: true }),
    );
    if (form.cards.length + list.length > 30) {
      setError("한 매거진에는 최대 30장까지 등록할 수 있어요.");
      return;
    }
    setUploading(true);
    setError("");
    let completed = 0;
    try {
      for (const file of list) {
        if (
          !["image/jpeg", "image/png"].includes(file.type) ||
          file.size > 15 * 1024 * 1024
        )
          throw new Error(
            `${file.name}: JPG·PNG, 파일당 15MB 이하로 올려 주세요.`,
          );
        const asset = await api.upload(file);
        setForm((prev) => ({
          ...prev,
          cards: [
            ...prev.cards,
            {
              assetId: asset.id,
              imageUrl: asset.imageUrl,
              alt: file.name.replace(/\.[^.]+$/, ""),
              description: "",
              links: [],
            },
          ],
        }));
        setDirty(true);
        completed++;
      }
    } catch (e) {
      setError(
        `${errorText(e)}${completed ? ` (${completed}장은 등록되었어요.)` : ""}`,
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }
  if (!authenticated) return <Login onLogin={() => setAuthenticated(true)} />;
  if (loading) return <Loading />;
  if (id && !form.title && error)
    return (
      <Status title={error}>
        <Link to="/admin" className="button">
          관리 목록으로
        </Link>
      </Status>
    );
  return (
    <form
      className="editor page-width"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        setNotice("");
        try {
          const saved = await api.save(id, form);
          setDirty(false);
          setForm(saved);
          setNotice(
            saved.published ? "매거진이 공개되었어요." : "임시저장했어요.",
          );
          if (!id) navigate(`/admin/${saved.id}`, { replace: true });
        } catch (err) {
          setError(errorText(err));
          if (err instanceof ApiError && err.status === 401)
            setAuthenticated(false);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="admin-heading">
        <div>
          <Link
            className="text-link"
            to="/admin"
            onClick={(e) => {
              if (
                dirty &&
                !window.confirm("저장하지 않은 변경사항이 있어요. 나갈까요?")
              )
                e.preventDefault();
            }}
          >
            <ChevronLeft size={16} /> 관리 목록
          </Link>
          <h1>{id ? "매거진 수정" : "새로운 월간샤인"}</h1>
        </div>
        <button className="button dark" disabled={busy || uploading}>
          <Save size={18} />
          {busy ? "저장 중" : "저장하기"}
        </button>
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="success-box" role="status">
          <Check size={18} />
          {notice}
          {form.published && id && (
            <Link to={`/issues/${id}`}>공개 페이지 보기</Link>
          )}
        </div>
      )}
      <div className="editor-layout">
        <section className="editor-section">
          <h2>매거진 정보</h2>
          <div className="form-row">
            <label>
              발행 연도
              <input
                type="number"
                min="2000"
                max="2100"
                required
                value={form.year}
                onChange={(e) => update({ year: Number(e.target.value) })}
              />
            </label>
            <label>
              발행 월
              <select
                value={form.month}
                onChange={(e) => update({ month: Number(e.target.value) })}
              >
                {months.map((_, i) => (
                  <option value={i + 1} key={i}>
                    {i + 1}월
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            매거진 제목
            <input
              required
              maxLength={100}
              placeholder="예: 27년 1월 월간샤인"
              value={form.title}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <div className="title-suggestions">
            <span>
              <Sparkles size={14} /> 제목 제안
            </span>
            {[
              `${String(form.year).slice(-2)}년 ${form.month}월 월간샤인`,
              `${form.month}월 월간샤인`,
              `${form.year}.${String(form.month).padStart(2, "0")} · 함께 빛나는 샤인`,
            ].map((title) => (
              <button
                type="button"
                key={title}
                onClick={() => update({ title })}
              >
                {title}
              </button>
            ))}
          </div>
          <label>
            매거진 소개
            <textarea
              rows={5}
              maxLength={5000}
              placeholder="이번 달 샤인의 이야기를 소개해 주세요."
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>
          <div className="publish-control">
            <div>
              <h3>매거진 공개</h3>
              <p>
                {form.published
                  ? "저장하면 누구나 읽을 수 있어요."
                  : "임시저장한 매거진은 관리자에게만 보여요."}
              </p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => update({ published: e.target.checked })}
                aria-label="매거진 공개"
              />
              <span />
            </label>
          </div>
          <p className="editor-tip">
            첫 번째 이미지가 갤러리의 표지가 됩니다.
            <br />
            공개하려면 이미지를 한 장 이상 등록해 주세요.
          </p>
        </section>
        <section className="editor-section cards-section">
          <div className="cards-heading">
            <h2>
              카드뉴스 <span>{form.cards.length}</span>
            </h2>
            <span>최대 30장</span>
          </div>
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            multiple
            accept="image/jpeg,image/png"
            aria-label="카드뉴스 이미지 선택"
            onChange={(e) => upload(e.target.files)}
          />
          <button
            type="button"
            className={`upload-zone ${uploading ? "uploading" : ""}`}
            disabled={uploading || busy}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!uploading && !busy) upload(e.dataTransfer.files);
            }}
          >
            {uploading ? <LoaderCircle className="spin" /> : <ImagePlus />}
            <b>
              {uploading
                ? "이미지를 올리고 있어요…"
                : "이미지를 끌어놓거나 선택해 주세요"}
            </b>
            <span>JPG, PNG · 파일당 15MB 이하 · 파일명 순으로 추가</span>
          </button>
          <div className="editor-cards">
            {form.cards.map((card, n) => (
              <article className="editor-card" key={card.assetId + n}>
                <div className="editor-card-heading">
                  <span>
                    <GripVertical size={16} /> {String(n + 1).padStart(2, "0")}{" "}
                    {n === 0 && <b>표지</b>}
                  </span>
                  <div className="action-row">
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`${n + 1}페이지 위로 이동`}
                      disabled={n === 0 || uploading}
                      onClick={() => move(n, -1)}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`${n + 1}페이지 아래로 이동`}
                      disabled={n === form.cards.length - 1 || uploading}
                      onClick={() => move(n, 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      className="icon-button danger"
                      type="button"
                      aria-label={`${n + 1}페이지 제거`}
                      disabled={uploading}
                      onClick={() =>
                        update({ cards: form.cards.filter((_, i) => i !== n) })
                      }
                    >
                      <X size={17} />
                    </button>
                  </div>
                </div>
                <div className="editor-card-body">
                  <img src={card.imageUrl} alt={card.alt} />
                  <div>
                    <label>
                      페이지 제목 / 이미지 설명
                      <input
                        value={card.alt}
                        maxLength={200}
                        required
                        onChange={(e) => updateCard(n, { alt: e.target.value })}
                      />
                    </label>
                    <label>
                      설명 텍스트
                      <textarea
                        rows={3}
                        maxLength={5000}
                        placeholder="이 페이지에 덧붙일 이야기 (선택)"
                        value={card.description}
                        onChange={(e) =>
                          updateCard(n, { description: e.target.value })
                        }
                      />
                    </label>
                  </div>
                </div>
                <div className="card-links">
                  {card.links.map((link, l) => (
                    <div className="link-edit" key={l}>
                      <Link2 size={16} />
                      <input
                        aria-label={`${n + 1}페이지 링크 ${l + 1} 버튼 이름`}
                        required
                        maxLength={80}
                        placeholder="버튼 이름"
                        value={link.label}
                        onChange={(e) =>
                          updateCard(n, {
                            links: card.links.map((item, i) =>
                              i === l
                                ? { ...item, label: e.target.value }
                                : item,
                            ),
                          })
                        }
                      />
                      <input
                        aria-label={`${n + 1}페이지 링크 ${l + 1} 주소`}
                        required
                        type="url"
                        pattern="https?://.+"
                        maxLength={2000}
                        placeholder="https://"
                        value={link.url}
                        onChange={(e) =>
                          updateCard(n, {
                            links: card.links.map((item, i) =>
                              i === l ? { ...item, url: e.target.value } : item,
                            ),
                          })
                        }
                      />
                      <button
                        className="icon-button"
                        type="button"
                        aria-label="링크 제거"
                        onClick={() =>
                          updateCard(n, {
                            links: card.links.filter((_, i) => i !== l),
                          })
                        }
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  {card.links.length < 5 && (
                    <button
                      className="text-link"
                      type="button"
                      onClick={() =>
                        updateCard(n, {
                          links: [...card.links, { label: "", url: "" }],
                        })
                      }
                    >
                      <Plus size={15} /> 바로가기 링크 추가
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </form>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);

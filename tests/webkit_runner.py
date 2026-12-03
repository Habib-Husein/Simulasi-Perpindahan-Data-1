"""Penggerak WebKitGTK untuk komputer Linux dengan display GTK. Menjalankan halaman asli."""
import ctypes as C, os, time, json
P=C.c_void_p; S=C.c_char_p; I=C.c_int; B=C.c_bool
def lib(name):return C.CDLL(name)
gtk=lib('libgtk-3.so.0');web=lib('libwebkit2gtk-4.1.so.0');glib=lib('libglib-2.0.so.0');obj=lib('libgobject-2.0.so.0');jsc=lib('libjavascriptcoregtk-4.1.so.0');cairo=lib('libcairo.so.2')
def f(l,n,result,*args):
 fn=getattr(l,n);fn.restype=result;fn.argtypes=args;return fn
f(gtk,'gtk_init',None,P,P)(None,None)
win=f(gtk,'gtk_window_new',P,I); size=f(gtk,'gtk_window_set_default_size',None,P,I,I)
ctx=f(web,'webkit_web_context_new_ephemeral',P)
wv=f(web,'webkit_web_view_new_with_context',P,P);gadd=f(gtk,'gtk_container_add',None,P,P);show=f(gtk,'gtk_widget_show_all',None,P)
load=f(web,'webkit_web_view_load_uri',None,P,S);iterate=f(glib,'g_main_context_iteration',I,P,I)
cb=C.CFUNCTYPE(None,P,P,P)
run=f(web,'webkit_web_view_evaluate_javascript',None,P,S,C.c_ssize_t,P,P,P,cb,P)
finish=f(web,'webkit_web_view_evaluate_javascript_finish',P,P,P,C.POINTER(P))
string=f(jsc,'jsc_value_to_string',S,P)
snap=f(web,'webkit_web_view_get_snapshot',None,P,I,I,P,cb,P);sdone=f(web,'webkit_web_view_get_snapshot_finish',P,P,P,C.POINTER(P));png=f(cairo,'cairo_surface_write_to_png',I,P,S)
def pump(t=.1):
 end=time.time()+t
 while time.time()<end:
  while iterate(None,0): pass
  time.sleep(.003)
class Browser:
 def __init__(self,w,h):
  self.ctx=ctx();self.win=win(0);size(self.win,w,h);self.view=wv(self.ctx);gadd(self.win,self.view);show(self.win)
 def goto(self,url):load(self.view,url.encode());pump(.7)
 def js(self,expr):
  result=[]
  @cb
  def cbk(src,res,d):
   err=P();v=finish(src,res,C.byref(err))
   result.append(string(v).decode() if v else None)
  run(self.view,('JSON.stringify('+expr+')').encode(),-1,None,None,None,cbk,None)
  end=time.time()+5
  while not result and time.time()<end:pump(.01)
  if not result or result[0] is None:raise RuntimeError('Evaluasi JavaScript gagal: '+expr[:100])
  return None if result[0]=='undefined' else json.loads(result[0])
 def snapshot(self,path):
  done=[]
  @cb
  def cbk(src,res,d):
   err=P();surf=sdone(src,res,C.byref(err)); done.append(png(surf,str(path).encode()) if surf else -1)
  snap(self.view,1,0,None,cbk,None)
  while not done:pump(.02)
  assert done==[0],done
from pathlib import Path
from types import SimpleNamespace
from contextlib import contextmanager
import base64, tempfile
def tunggu(fn, t=8):
 end=time.monotonic()+t
 while time.monotonic()<end:
  try:
   val=fn()
   if val:return val
  except RuntimeError:pass
  pump(.04)
 raise AssertionError('Waktu tunggu habis.')
Q=json.dumps
class Loc:
 def __init__(self,p,expr):self.p=p;self.expr=expr;self.first=self
 def expr1(self):return '('+self.expr+')[0]'
 def text(self):return self.p.js('('+self.expr1()+'?.innerText??"")')
 def inner_text(self):return self.text()
 def click(self):
  tunggu(lambda:self.p.js('!!'+self.expr1()))
  self.p.js('(()=>{const e='+self.expr1()+';if(!e||e.disabled)throw Error();e.click();return true})()')
  pump(.06)
  tunggu(lambda:self.p.js('document.querySelector("main")?.getAttribute("aria-busy")!=="true"'))
 def fill(self,s):self.p.js('('+self.expr1()+'.value='+Q(s)+')')
 def filter(self,has_text):return Loc(self.p,'('+self.expr+').filter(e=>e.innerText.includes('+Q(has_text)+'))')
 def get_by_role(self,role,name,exact=True):return self.p.findrole(role,name,self.expr1())
 def is_enabled(self):return self.p.js('!'+self.expr1()+'.disabled')
 def set_input_files(self,d):
  enc=base64.b64encode(d['buffer']).decode()
  self.p.js('(()=>{let t=new DataTransfer();t.items.add(new File([Uint8Array.from(atob('+Q(enc)+'),c=>c.charCodeAt(0))],'+Q(d['name'])+',{type:"text/csv"}));'+self.expr1()+'.files=t.files;return true})()')
class Check:
 def __init__(self,l):self.l=l
 def to_be_visible(self):
  try:tunggu(lambda:self.l.p.js('!!'+self.l.expr1()+'?.getClientRects().length'))
  except:raise AssertionError(self.l.expr+' | '+self.l.p.js('document.body.innerText')[:1600])
 def to_contain_text(self,s):tunggu(lambda:s in self.l.text())
def expect(l):return Check(l)
Sig=C.CFUNCTYPE(None,P,P,P)
Decide=C.CFUNCTYPE(I,P,S,P)
sig=f(obj,'g_signal_connect_data',C.c_ulong,P,S,P,P,P,I)
dest=f(web,'webkit_download_set_destination',None,P,S)
reload_view=f(web,'webkit_web_view_reload',None,P)
class Page(Browser):
 def __init__(self,w,h):
  super().__init__(w,h);self.download=None;self.downloads=tempfile.TemporaryDirectory()
  @Decide
  def choose(d,name,user):
   dest(d,self.download.as_uri().encode());return 1
  @Sig
  def started(context,d,user):
   if self.download:sig(d,b'decide-destination',choose,None,None,0)
  self.callbacks=(choose,started)
  sig(self.ctx,b'download-started',started,None,None,0)
 def goto(self,url):
  super().goto(url)
  tunggu(lambda:self.js('document.querySelector("main h1,main h2")!==null'))
 def reload(self):
  reload_view(self.view);pump(.3)
  tunggu(lambda:self.js('document.querySelector("main h1,main h2")!==null'))
 def on(self,event,handler):pass
 def js(self,expr):
  return super().js(expr)
 def locator(self,s):return Loc(self,'Array.from(document.querySelectorAll('+Q(s)+'))')
 def get_by_text(self,s,exact=True):
  test='e.innerText?.trim()==='+Q(s) if exact else 'e.innerText?.includes('+Q(s)+')'
  return Loc(self,'Array.from(document.querySelectorAll("body *")).reverse().filter(e=>'+test+')')
 def findrole(self,r,n,parent='document'):
  tag={'button':'button','link':'a'}[r]
  return Loc(self,'Array.from(('+parent+').querySelectorAll('+Q(tag)+')).filter(e=>e.innerText.trim()==='+Q(n)+')')
 def get_by_role(self,r,name,exact=True):return self.findrole(r,name)
 def evaluate(self,expr,arg=None):
  if arg is not None:expr='('+expr+')('+Q(arg)+')'
  return self.js(expr)
 def screenshot(self,path,**opts):pump(.15);self.snapshot(path)
 @contextmanager
 def expect_download(self):
  fd,fpath=tempfile.mkstemp(dir=self.downloads.name,suffix='.csv')
  os.close(fd);os.unlink(fpath)
  self.download=Path(fpath)
  try:
   yield SimpleNamespace(value=SimpleNamespace(path=lambda:fpath))
   tunggu(lambda:self.download.exists() and self.download.stat().st_size)
  finally:self.download=None
class Harness:
 def __init__(self):self.chromium=self;self.pages=[]
 def launch(self,**opts):return self
 def new_context(self,viewport,**opts):
  def create():
   page=Page(viewport['width'],viewport['height']);self.pages.append(page);return page
  return SimpleNamespace(new_page=create)
 def close(self):
  for page in self.pages:page.downloads.cleanup()
@contextmanager
def sync_playwright():yield Harness()
dialog_type=f(web,'webkit_script_dialog_get_dialog_type',I,P)
dialog_ok=f(web,'webkit_script_dialog_confirm_set_confirmed',None,P,I)
Dlg=C.CFUNCTYPE(I,P,P,P)
@Dlg
def terima(view,d,user):
 if dialog_type(d)==1:dialog_ok(d,1)
 return 1
def bind_dialog(self,event,handler):
 if event=='dialog':sig(self.view,b'script-dialog',terima,None,None,0)
Page.on=bind_dialog

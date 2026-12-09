import {ArrowDownRight,ArrowUpRight,Monitor,ShieldCheck} from 'lucide-react';

export default function ClubIntro(){
 return <><nav className="club-nav" aria-label="시작 화면 메뉴"><a href="/" className="club-wordmark"><span className="club-symbol">w.</span>월드당구장</a><span className="club-nav-note">World Billiard Club</span><a href="#access">매장 연결 <ArrowUpRight size={16}/></a></nav>
 <header className="club-hero"><span className="club-kicker"><i/> 월드당구장 매장 관리</span><h1>경기는 테이블에서.<br/><span>관리는 한 화면에서.</span></h1><p>이용 시간부터 점수, 상품 주문과 정산까지.<br/>카운터와 당구대가 같은 기록으로 연결됩니다.</p><a className="club-cta" href="#access">월드당구장 접속하기 <ArrowDownRight size={18}/></a><div className="club-facts"><span>국제식 대대 5대</span><i/><span>일반 4구 5대</span><i/><span>실시간 점수판</span></div></header>
 <div className="club-visual" aria-hidden="true"><div className="club-orbit"/><div className="club-table"><div className="club-cloth"><i className="ball white"/><i className="ball yellow"/><i className="ball red"/><span>WORLD<br/>BILLIARD CLUB</span><div className="cue"/></div></div><div className="club-visual-label"><span>한 공간, 하나의 기록</span><b>Play. Connect.</b></div><div className="club-visual-chip"><Monitor size={18}/><span>당구대와 카운터 연결</span></div></div>
 <div className="access-section-head" id="access"><div><span className="club-kicker">Connect to your club</span><h2>사용할 화면을 연결하세요</h2></div><p><ShieldCheck size={16}/> 관리자와 등록된 기기만 접속할 수 있어요.</p></div></>;
}

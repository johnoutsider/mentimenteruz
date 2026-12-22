// QO'LDA YOZILGAN interaktiv slaydlar (Mentimeter uslubida). Savollar matni: backend/Enaee.Live/interactions.json.
import { JoinSlide, LiveSlide } from "@/components/live/LiveSlide";

export const SlideJoin = () => <JoinSlide />;
export const SlidePollTanishuv = () => <LiveSlide id="tanishuv" kicker="SO'ROVNOMA" />;
export const SlideScaleTasir = () => <LiveSlide id="tasir" kicker="BAHOLANG: 1 DAN 5 GACHA" />;
export const SlideCloudKutish = () => <LiveSlide id="kutish" kicker="SO'ZLAR BULUTI" />;
export const SlideQa = () => <LiveSlide id="savollar" kicker="SAVOL-JAVOB" />;

export { ReviewSlide as SlideReview } from "@/components/live/ReviewSlide";

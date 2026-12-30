import type {
  NotificationTitlePart,
  notification as source,
} from "../en/notification";
import { isolate } from "../../bidi";
import { plural } from "../../plural";

function strong(text: string): NotificationTitlePart {
  return { text, strong: true };
}

function plain(text: string): NotificationTitlePart {
  return { text, strong: false };
}

export const notification = {
  title: {
    pair: (actor: string, partner: string) => [
      strong(actor),
      plain(" و"),
      strong(partner),
    ],
    groupMemberJoined: (actor: string, group: string) => [
      plain("انضم "),
      strong(actor),
      plain(" إلى "),
      strong(group),
    ],
    gamePlayerJoined: (subject: NotificationTitlePart[], game: string) => [
      plain("انضم "),
      ...subject,
      plain(" إلى "),
      strong(game),
    ],
    gamePlayerJoinedViaWaitlist: (
      subject: NotificationTitlePart[],
      game: string,
    ) => [
      plain("انتقل "),
      ...subject,
      plain(" من قائمة الانتظار إلى "),
      strong(game),
    ],
    gamePlayerLeft: (actor: string, game: string) => [
      plain("غادر "),
      strong(actor),
      plain(" "),
      strong(game),
    ],
    gamePlayerLeftWithPartner: (
      actor: string,
      game: string,
      partner: string,
    ) => [
      plain("غادر "),
      strong(actor),
      plain(" "),
      strong(game),
      plain(". وأُزيل "),
      strong(partner),
      plain(" معه"),
    ],
    gameSeatedByOrganizer: (actor: string, game: string) => [
      plain("أضافك "),
      strong(actor),
      plain(" إلى "),
      strong(game),
    ],
    gameSideChanged: (actor: string, game: string) => [
      plain("غيّر "),
      strong(actor),
      plain(" جهتك في "),
      strong(game),
    ],
    gameTeamChanged: (actor: string, game: string) => [
      plain("غيّر "),
      strong(actor),
      plain(" الفرق في "),
      strong(game),
      plain(". اطّلع على مكانك الجديد"),
    ],
    gameMovedToWaitlist: (actor: string, game: string) => [
      plain("خفّض "),
      strong(actor),
      plain(" عدد اللاعبين في "),
      strong(game),
      plain(". أنت الآن في قائمة الانتظار وتستعيد مكانك حين يتوفر"),
    ],
    tournamentMovedToWaitlist: (actor: string, game: string) => [
      plain("خفّض "),
      strong(actor),
      plain(" عدد الفرق في "),
      strong(game),
      plain(". أنت الآن في قائمة الانتظار وتستعيد مكانك حين يتوفر"),
    ],
    matchScoreToConfirm: (actor: string, game: string) => [
      plain("أدخل "),
      strong(actor),
      plain(" نتيجتك في "),
      strong(game),
      plain(". أكّدها أو صحّحها"),
    ],
    teamsPosted: (actor: string, game: string, partner: string | null) =>
      partner
        ? [
            plain("نشر "),
            strong(actor),
            plain(" فرق "),
            strong(game),
            plain(". أنت مع "),
            strong(partner),
          ]
        : [
            plain("نشر "),
            strong(actor),
            plain(" فرق "),
            strong(game),
            plain(". تنتظر في القائمة شريكًا"),
          ],
    kingCourtsPosted: (actor: string, game: string) => [
      plain("نشر "),
      strong(actor),
      plain(" ملاعب البداية في "),
      strong(game),
      plain(". اطّلع على ملعبك"),
    ],
    kingFinalOrderPosted: (actor: string, game: string) => [
      plain("نشر "),
      strong(actor),
      plain(" الترتيب النهائي في "),
      strong(game),
      plain(". اطّلع على ترتيبك"),
    ],
    kingPlaceAwarded: (place: string, game: string) => [
      plain("حلولك في المركز "),
      strong(place),
      plain(" في "),
      strong(game),
      plain(" حرّك مستواك"),
    ],
    historyLinked: (gameCount: number) => [
      plain("ربطنا "),
      strong(
        plural("ar", gameCount, {
          one: "مباراة واحدة",
          two: "مباراتين",
          few: "{n} مباريات",
          many: "{n} مباراة",
          other: "{n} مباراة",
        }),
      ),
      plain(" لُعبت برقمك"),
    ],
    levelAdjusted: (level: string) => [
      plain("عُدِّل مستواك إلى "),
      strong(level),
      plain(" بناءً على أدائك"),
    ],
    levelDisputeRaised: (actor: string, level: string) => [
      plain("اعترض "),
      strong(actor),
      plain(" على تعديل مستواه إلى "),
      strong(level),
    ],
    levelDisputeUpheld: (level: string) => [
      plain("قبل Temba اعتراضك على المستوى. مستواك الآن "),
      strong(level),
    ],
    levelDisputeDismissed: (level: string) => [
      plain("رفض Temba اعتراضك على المستوى. يبقى مستواك عند "),
      strong(level),
    ],
    tierPointsAdjusted: (actor: string, group: string) => [
      plain("عدّل "),
      strong(actor),
      plain(" نقاط فئتك في "),
      strong(group),
    ],
    tierBandChanged: (band: string, group: string) => [
      plain("صرت الآن "),
      strong(band),
      plain(" في "),
      strong(group),
    ],
    levelConfirmed: (sport: string) => [
      plain("تأكّد مستواك في "),
      strong(sport),
    ],
    levelRecalculated: [
      plain("أُعيد حساب مستواك في البادل وفق قواعد المستوى الجديدة"),
    ],
    gameFinished: (game: string) => [plain("انتهت "), strong(game)],
    gamePaymentReminder: (actor: string, game: string) => [
      plain("ذكّرك "),
      strong(actor),
      plain(" بالدفع لـ "),
      strong(game),
    ],
    gamePaymentClaimed: (actor: string, game: string) => [
      plain("يقول "),
      strong(actor),
      plain(" إنه دفع لـ "),
      strong(game),
    ],
    gamePaymentNotReceived: (actor: string, game: string) => [
      plain("لم يستلم "),
      strong(actor),
      plain(" دفعتك لـ "),
      strong(game),
    ],
    footballDraftShared: (actor: string, game: string) => [
      plain("حفظ "),
      strong(actor),
      plain(" مسودة الفرق لـ "),
      strong(game),
      plain(". أنت قائد: اطّلع عليها قبل نشرها"),
    ],
    footballDraftChanged: (actor: string, game: string) => [
      plain("غيّر "),
      strong(actor),
      plain(" فريقك في مسودة "),
      strong(game),
      plain(". ألقِ نظرة أخرى"),
    ],
    footballDraftApproved: (actor: string, game: string) => [
      plain("وافق "),
      strong(actor),
      plain(" على فريقه في مسودة "),
      strong(game),
    ],
    footballDraftChangeAsked: (actor: string, game: string) => [
      plain("طلب "),
      strong(actor),
      plain(" تغييرًا في فريقه في مسودة "),
      strong(game),
    ],
    footballPickRoomOpened: (actor: string, game: string) => [
      plain("فتح "),
      strong(actor),
      plain(" غرفة الاختيار لـ "),
      strong(game),
      plain(". أنت قائد: ادخل لتختار فريقك"),
    ],
    footballPickReminder: (actor: string, game: string) => [
      strong(actor),
      plain(" بانتظارك في غرفة الاختيار لـ "),
      strong(game),
    ],
    footballPickDone: (actor: string, game: string) => [
      plain("أجرى "),
      strong(actor),
      plain(" آخر اختيار لـ "),
      strong(game),
      plain(". الفريقان جاهزان مسودةً"),
    ],
    footballPickDoneWithoutPick: (game: string) => [
      plain("اكتمل اختيار فريقَي "),
      strong(game),
      plain(". الفريقان جاهزان مسودةً"),
    ],
    markReceived: (actor: string, kind: string, game: string) => [
      plain("منحك "),
      strong(actor),
      plain(" وسام "),
      strong(kind),
      plain(" في "),
      strong(game),
    ],
    mvpDecided: (mvp: string, game: string) => [
      strong(mvp),
      plain(" نجم مباراة "),
      strong(game),
    ],
    youAreMvp: (game: string) => [plain("أنت نجم مباراة "), strong(game)],
    performanceRatingsOpen: (game: string) => [
      plain("قيّم لاعبي "),
      strong(game),
    ],
    performanceRatingsClosed: (game: string) => [
      plain("صدرت تقييمات "),
      strong(game),
    ],
    matchDisputeRaised: (actor: string, game: string) => [
      plain("اعترض "),
      strong(actor),
      plain(" على نتيجة "),
      strong(game),
    ],
    matchDisputeUpheld: (game: string) => [
      plain("قبل Temba اعتراضك على "),
      strong(game),
    ],
    matchDisputeUpheldFor: (actor: string, game: string) => [
      plain("قبل Temba اعتراض "),
      strong(actor),
      plain(" على "),
      strong(game),
    ],
    matchDisputeDismissed: (game: string) => [
      plain("رفض Temba اعتراضك على "),
      strong(game),
    ],
    matchDisputeDismissedFor: (actor: string, game: string) => [
      plain("رفض Temba اعتراض "),
      strong(actor),
      plain(" على "),
      strong(game),
    ],
    matchDisputeSuperseded: (actor: string, game: string) => [
      plain("أعاد "),
      strong(actor),
      plain(" فتح نتيجة "),
      strong(game),
    ],
    mvpTieBreak: (game: string) => [
      plain("تعادل في التصويت على "),
      strong(game),
      plain(". اختر نجم المباراة."),
    ],
    groupJoinRequested: (actor: string, group: string) => [
      plain("طلب "),
      strong(actor),
      plain(" الانضمام إلى "),
      strong(group),
    ],
    groupJoinRequestedWithSeat: (
      actor: string,
      group: string,
      game: string,
    ) => [
      plain("طلب "),
      strong(actor),
      plain(" الانضمام إلى "),
      strong(group),
      plain(" وحجز مكان في "),
      strong(game),
    ],
    groupJoinApproved: (actor: string, group: string) => [
      plain("وافق "),
      strong(actor),
      plain(" عليك. أنت الآن في "),
      strong(group),
    ],
    groupJoinApprovedWithSeat: (actor: string, group: string, game: string) => [
      plain("وافق "),
      strong(actor),
      plain(" عليك. أنت في "),
      strong(game),
      plain(" وعضو في "),
      strong(group),
    ],
    groupJoinDeclined: (actor: string, group: string) => [
      plain("رفض "),
      strong(actor),
      plain(" طلبك للانضمام إلى "),
      strong(group),
    ],
    levelRangeRequested: (actor: string, game: string) => [
      plain("طلب "),
      strong(actor),
      plain(" اللعب في "),
      strong(game),
      plain(" خارج نطاق المستوى"),
    ],
    levelRangeApproved: (actor: string, game: string) => [
      plain("وافق "),
      strong(actor),
      plain(" على لعبك في "),
      strong(game),
    ],
    levelRangeDeclined: (actor: string, game: string) => [
      plain("رفض "),
      strong(actor),
      plain(" طلبك للعب في "),
      strong(game),
    ],
    gameJoinRequested: (actor: string, game: string) => [
      plain("طلب "),
      strong(actor),
      plain(" الانضمام إلى "),
      strong(game),
    ],
    gameJoinApproved: (actor: string, game: string) => [
      plain("وافق "),
      strong(actor),
      plain(" على طلبك للانضمام إلى "),
      strong(game),
    ],
    gameJoinDeclined: (actor: string, game: string) => [
      plain("رفض "),
      strong(actor),
      plain(" طلبك للانضمام إلى "),
      strong(game),
    ],
    teamInviteReceived: (actor: string, team: string) => [
      plain("دعاك "),
      strong(actor),
      plain(" إلى "),
      strong(team),
    ],
    teamInviteReceivedUnnamed: (actor: string) => [
      plain("دعاك "),
      strong(actor),
      plain(" إلى فريقه"),
    ],
    challengeExpired: (team: string) => [
      plain("انتهت مدة تحدي "),
      strong(team),
    ],
    challengeExpiredUnnamed: [plain("انتهت مدة تحدي فريقك")],
    challengeProposalReceived: (team: string) => [
      strong(team),
      plain(" اقترح وقتًا لتحديك"),
    ],
    challengeProposalReceivedUnnamed: [plain("اقترح فريق وقتًا لتحديك")],
    challengeProposalDeclined: (team: string) => [
      strong(team),
      plain(" طلب وقتًا آخر"),
    ],
    challengeProposalDeclinedUnnamed: [plain("رُفض عرضك: وقت آخر")],
    challengeProposalExpired: (team: string) => [
      plain("انتهت مدة عرضك إلى "),
      strong(team),
    ],
    challengeProposalExpiredUnnamed: [plain("انتهت مدة عرض فريقك")],
    challengeProposalConfirmed: (team: string) => [
      plain("صارت مباراة: تلعبون ضد "),
      strong(team),
    ],
    challengeProposalConfirmedUnnamed: [plain("صار تحديك مباراة")],
    challengeProposalPassedOver: (team: string) => [
      strong(team),
      plain(" أكّد عرضًا آخر"),
    ],
    challengeProposalPassedOverUnnamed: [plain("تأكّد عرض آخر")],
    challengeSquadDue: (team: string) => [
      plain("سمِّ تشكيلتك للمباراة ضد "),
      strong(team),
    ],
    challengeSquadDueUnnamed: [plain("سمِّ تشكيلتك للمباراة")],
    challengeSquadNamed: (team: string) => [
      plain("أنت في التشكيلة للعب ضد "),
      strong(team),
    ],
    challengeSquadNamedUnnamed: [plain("أنت في تشكيلة تحدٍّ")],
    challengeRematchNudge: (team: string) => [
      strong(team),
      plain(" يتحداكم في مباراة إعادة"),
    ],
    challengeRematchNudgeUnnamed: [
      plain("فريق لعبتم ضده يتحداكم في مباراة إعادة"),
    ],
    challengeRequestReceived: (team: string) => [
      strong(team),
      plain(" طلب تحديًا"),
    ],
    challengeRequestReceivedUnnamed: [plain("طلب فريق تحديًا")],
    challengeRequestSuggestionAccepted: (team: string) => [
      strong(team),
      plain(" قبل الوقت الجديد"),
    ],
    challengeRequestSuggestionAcceptedUnnamed: [plain("قبل فريق الوقت الجديد")],
    challengeRequestWithdrawn: (team: string) => [
      strong(team),
      plain(" سحب طلبه"),
    ],
    challengeRequestWithdrawnUnnamed: [plain("سحب فريق طلبه")],
    challengeRequestAgreed: [plain("تمبا يحجز الملعب لتحديك")],
    challengeRequestSuggested: [plain("اقترح تمبا وقتًا جديدًا")],
    challengeRequestPosted: [plain("نُشر تحديك")],
    challengeRequestDeclined: [plain("لم يتمكن تمبا من حجز تحديك")],
    challengeRequestExpired: [plain("انتهت مهلة طلبك")],
    scoreAdded: [strong("أُضيفت النتيجة")],
    markedNotPlayed: [strong("سُجّلت أنها لم تُلعب")],
    markedNotPlayedBy: (actor: string, game: string) => [
      plain("سجّل "),
      strong(actor),
      plain(" أن "),
      strong(game),
      plain(" لم تُلعب"),
    ],
  },
  subline: {
    gameDay: (day: string) => `${day}.`,
    gameDayAt: (day: string, venue: string) => `${day} في ${isolate(venue)}.`,
    waitingForOne: (name: string) => `بانتظار تأكيد ${name}.`,
    waitingForEither: (first: string, second: string) =>
      `بانتظار تأكيد ${first} أو ${second}.`,
    waitingForOtherSide: "بانتظار تأكيد الطرف الآخر.",
    othersTold: (n: number) =>
      plural("ar", n, {
        one: "أُبلغ اللاعب الآخر.",
        two: "أُبلغ اللاعبان الآخران.",
        few: "أُبلغ اللاعبون الـ{n} الآخرون.",
        many: "أُبلغ اللاعبون الـ{n} الآخرون.",
        other: "أُبلغ اللاعبون الـ{n} الآخرون.",
      }),
    playedAfterAll: "إن كنتم قد لعبتم، فما زال بإمكانكم إضافة النتيجة.",
    everyMatchIn: "كل المباريات مسجّلة.",
    seeYourResults: "اطّلع على نتائجك.",
    marksOpen: (when: string) => `امنح أوسمتك قبل ${when}.`,
    decideOnGame: "وافق أو ارفض من صفحة المباراة.",
    voteOnGame: "تلزم موافقة كل اللاعبين. أجب من صفحة المباراة.",
    decideOnGroup: "وافق أو ارفض من صفحة المجموعة.",
    takeYourSeat: "يمكنك الانضمام إلى المباراة الآن.",
    acceptInTeams: "اقبلها أو ارفضها من الميدان.",
    postAgain: "لم يصل أي عرض. اطلب من تمبا تحديًا آخر من الميدان.",
    postedExpired: "لم يقبله أي فريق. اطلب تحديًا آخر من الميدان.",
    confirmOrAnotherTime: "أكّده أو اطلب وقتًا آخر خلال 48 ساعة.",
    proposeAgain: "أرسل عرضًا جديدًا ما دام التحدي مفتوحًا.",
    bothPairsSeated: "الزوجان في مقاعدهما. اطّلع على المباراة.",
    nameYourSquad: "سمِّ تشكيلتك من قائمة الفريق.",
    findAnother: "ابحث عن تحدٍّ آخر في لوحة التحديات المفتوحة.",
    kickOffTomorrow: "تنطلق المباراة بعد 24 ساعة.",
    seeWhoIsNamed: "اطّلع على المباراة ومن سُمّي معك.",
    acceptRematch: "اقبله لتقترح وقتًا وملعبًا.",
    acceptRematchPosted: "اقبله فيصير مباراة.",
    requestReceived: "وافق، أو اقترح وقتًا آخر، أو ارفض.",
    requestSuggestionAccepted: "احجز الملعب ثم انشر التحدي.",
    requestWithdrawn: "ألغِ حجز الملعب إن كنت حجزته.",
    requestAgreed: "يظهر على اللوحة بعد حجز الملعب.",
    requestSuggested: "اقبله أو ارفضه.",
    requestPosted: "يمكن للفرق قبوله الآن.",
    askAnotherTime: "اطلب وقتًا آخر.",
    tierAdjusted: (reason: string, from: string, to: string) =>
      `${reason}. من ${isolate(from)} إلى ${isolate(to)}.`,
    tierAdjustedWithNote: (
      reason: string,
      note: string,
      from: string,
      to: string,
    ) => `${reason}: «${note}» من ${isolate(from)} إلى ${isolate(to)}.`,
    ratingsOpen:
      "امنح كل لاعب من 1 إلى 10 خلال 24 ساعة. تتحرّك النقاط حين ترسلها.",
    ratingsOpenEveryone:
      "قيّم زملاءك، والخصوم إن أردت، خلال 24 ساعة. لا أحد يرى من أعطى ماذا.",
    ratingsOpenPadel:
      "قيّم شريكك، والخصوم إن أردت، وقل بأي مستوى لعب كل لاعب، خلال 24 ساعة. لا أحد يرى من أعطى ماذا.",
    tierPlaces: "الفئات مراكز، فحين يتحرّك لاعب يتحرّك غيره في الاتجاه الآخر.",
    gamePaymentReminder: "ادفع للمنظّم، ثم أخبره من صفحة المباراة.",
    gamePaymentClaimed: "أكّده حين تستلم المال.",
    levelConfirmed:
      "لم يعد المسار مخطّطًا. يواصل التحرّك في المباريات الموثّقة.",
    levelRecalculated: "افتح التصنيفات لترى موقعك.",
    kingPlaceAwarded: (from: string, to: string) =>
      `المستوى من ${isolate(from)} إلى ${isolate(to)}.`,
    ratingsClosed: (delta: string, points: string) =>
      `نقاط الفئة ${isolate(delta)}، والآن ${isolate(points)}.`,
    ratingsClosedOvr: (delta: string, ovr: string) =>
      `OVR ${isolate(delta)}، والآن ${isolate(ovr)}.`,
    ratingsClosedLevelCheck: (band: string, from: string, to: string) =>
      `وضعك اللاعبون في ${isolate(band)}: المستوى من ${isolate(from)} إلى ${isolate(to)}.`,
    ratingsClosedLevelCheckAgreed: (level: string) =>
      `وافق اللاعبون على مستواك، ${isolate(level)}.`,
    levelAdjusted: "تراه خاطئًا؟ يمكنك الاعتراض عليه.",
    levelDisputeUpheld: "أُلغي التعديل.",
    disputeUpheld: "النتيجة مفتوحة من جديد. أدخل النتيجة الصحيحة.",
    disputeDismissed: "تبقى النتيجة.",
    disputeSuperseded:
      "أُغلق اعتراضك. إن كانت النتيجة الجديدة خاطئة أيضًا فيمكنك الاعتراض عليها.",
  },
  gameNameWithDay: (format: string, day: string) => `${format} · ${day}`,
  earlier: "سابقًا",
  time: {
    justNow: "الآن",
    minutesAgo: (n: number) =>
      plural("ar", n, {
        one: "قبل دقيقة",
        two: "قبل دقيقتين",
        few: "قبل {n} دقائق",
        many: "قبل {n} دقيقة",
        other: "قبل {n} دقيقة",
      }),
    hoursAgo: (n: number) =>
      plural("ar", n, {
        one: "قبل ساعة",
        two: "قبل ساعتين",
        few: "قبل {n} ساعات",
        many: "قبل {n} ساعة",
        other: "قبل {n} ساعة",
      }),
    daysAgo: (n: number) =>
      plural("ar", n, {
        one: "قبل يوم",
        two: "قبل يومين",
        few: "قبل {n} أيام",
        many: "قبل {n} يومًا",
        other: "قبل {n} يوم",
      }),
  },
  invitesWaiting: (n: number) =>
    plural("ar", n, {
      one: "دعوة واحدة بانتظارك",
      two: "دعوتان بانتظارك",
      few: "{n} دعوات بانتظارك",
      many: "{n} دعوة بانتظارك",
      other: "{n} دعوة بانتظارك",
    }),
} satisfies typeof source;

document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".site-header");
  const navToggle = document.querySelector(".nav-toggle");
  const navMenu = document.querySelector(".nav-menu");

  // Sticky header
  const updateHeader = () => {
    header.classList.toggle("scrolled", window.scrollY > 20);
  };
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  // Mobile menu
  navToggle.addEventListener("click", () => {
    const open = navMenu.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("menu-open", open);
  });

  navMenu.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navMenu.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("menu-open");
    });
  });

  // Reveal animations
  const revealItems = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach(item => observer.observe(item));

  // Four Houses tabs
  const houseData = {
    strategy: {
      number: "HOUSE I",
      tag: "FOUNDATION",
      title: "Strategy & Positioning",
      description: "We start with the uncomfortable questions: who are you for, what do they need, and why should they choose you? Then we turn the answers into a social strategy your whole team can actually use.",
      list: [
        "Audience & competitor research",
        "Positioning & messaging framework",
        "Brand voice & content pillars",
        "Channel strategy & monthly roadmap"
      ],
      metric: "01 / 04"
    },
    creative: {
      number: "HOUSE II",
      tag: "ATTENTION",
      title: "Content & Creative",
      description: "Good content is not decoration. We build repeatable creative systems that translate your positioning into posts, videos, campaigns, and ideas people want to spend time with.",
      list: [
        "Creative direction & concepts",
        "Short-form video & social graphics",
        "Copywriting & campaign assets",
        "Content production systems"
      ],
      metric: "02 / 04"
    },
    community: {
      number: "HOUSE III",
      tag: "CONNECTION",
      title: "Community & Engagement",
      description: "Attention becomes valuable when people respond. We create the habits and systems that turn followers into participants, advocates, and a community around the brand.",
      list: [
        "Community management",
        "Social listening & response systems",
        "Engagement campaigns",
        "Audience feedback loops"
      ],
      metric: "03 / 04"
    },
    analytics: {
      number: "HOUSE IV",
      tag: "MOMENTUM",
      title: "Analytics & Scaling",
      description: "We connect creative activity to useful signals. Clear reporting shows what moved, what did not, and where the next experiment should go.",
      list: [
        "Performance dashboards",
        "ROI & conversion tracking",
        "Content testing & optimization",
        "Paid amplification strategy"
      ],
      metric: "04 / 04"
    }
  };

  const cards = document.querySelectorAll(".house-card");
  const detailNumber = document.querySelector("#detail-number");
  const detailTag = document.querySelector("#detail-tag");
  const detailTitle = document.querySelector("#detail-title");
  const detailDescription = document.querySelector("#detail-description");
  const detailList = document.querySelector("#detail-list");
  const detailMetric = document.querySelector("#detail-metric");

  cards.forEach(card => {
    card.addEventListener("click", () => {
      const data = houseData[card.dataset.house];
      cards.forEach(c => {
        const active = c === card;
        c.classList.toggle("active", active);
        c.setAttribute("aria-selected", String(active));
      });

      detailNumber.textContent = data.number;
      detailTag.textContent = data.tag;
      detailTitle.textContent = data.title;
      detailDescription.textContent = data.description;
      detailMetric.textContent = data.metric;
      detailList.innerHTML = data.list.map(item => `<li>${item}</li>`).join("");
    });
  });

  // Digital audit quiz
  const questions = [
    {
      house: "strategy",
      question: "What feels most unclear right now?",
      options: [
        "Who we're speaking to",
        "What makes us different",
        "What our content should stand for",
        "Which channels deserve our focus"
      ]
    },
    {
      house: "creative",
      question: "What's the biggest content challenge?",
      options: [
        "We don't have enough ideas",
        "Our content feels inconsistent",
        "People aren't stopping to engage",
        "Producing content takes too long"
      ]
    },
    {
      house: "community",
      question: "How would you describe your audience?",
      options: [
        "We have followers, but little conversation",
        "Engagement is unpredictable",
        "We struggle to respond consistently",
        "We want stronger brand loyalty"
      ]
    },
    {
      house: "analytics",
      question: "How confident are you in your numbers?",
      options: [
        "We barely track anything",
        "We track reach and engagement",
        "We have reports but lack clear actions",
        "We want to connect social to revenue"
      ]
    }
  ];

  let quizStep = 0;
  const answers = [];
  const quizContent = document.querySelector("#quiz-content");
  const quizCount = document.querySelector("#quiz-count");
  const quizProgress = document.querySelector("#quiz-progress");
  const quizNext = document.querySelector("#quiz-next");
  const quizBack = document.querySelector("#quiz-back");

  function renderQuestion() {
    const q = questions[quizStep];
    quizCount.textContent = `${String(quizStep + 1).padStart(2, "0")} / ${String(questions.length).padStart(2, "0")}`;
    quizProgress.style.width = `${((quizStep + 1) / questions.length) * 100}%`;

    quizContent.innerHTML = `
      <div class="quiz-question">${q.question}</div>
      <div class="quiz-options">
        ${q.options.map((option, index) => `
          <button class="quiz-option ${answers[quizStep] === index ? "selected" : ""}" data-index="${index}" type="button">
            ${option}
          </button>
        `).join("")}
      </div>
    `;

    quizContent.querySelectorAll(".quiz-option").forEach(button => {
      button.addEventListener("click", () => {
        answers[quizStep] = Number(button.dataset.index);
        quizContent.querySelectorAll(".quiz-option").forEach(b => b.classList.remove("selected"));
        button.classList.add("selected");
      });
    });

    quizBack.disabled = quizStep === 0;
    quizNext.textContent = quizStep === questions.length - 1 ? "See my result →" : "Next →";
  }

  function showResult() {
    const counts = { strategy: 0, creative: 0, community: 0, analytics: 0 };
    answers.forEach((answer, index) => {
      if (answer !== undefined) counts[questions[index].house] += 1;
    });

    const winningHouse = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const results = {
      strategy: {
        name: "Strategy",
        copy: "Your next unlock may be clarity: sharpen your positioning, audience, message, and channel priorities before producing more content."
      },
      creative: {
        name: "Content",
        copy: "Your next unlock may be creative consistency: build a repeatable system for ideas, formats, production, and campaigns."
      },
      community: {
        name: "Community",
        copy: "Your next unlock may be deeper connection: create stronger engagement habits and turn audience signals into relationships."
      },
      analytics: {
        name: "Analytics",
        copy: "Your next unlock may be measurement: connect content activity to useful business signals and make optimization part of the routine."
      }
    };

    const result = results[winningHouse];
    quizCount.textContent = "AUDIT COMPLETE";
    quizProgress.style.width = "100%";
    quizContent.innerHTML = `
      <div class="quiz-result">
        <div class="eyebrow">Your strongest signal</div>
        <h3>${result.name} House</h3>
        <p>${result.copy}</p>
        <a class="text-link" href="#contact">Talk to Four Houses <span>↗</span></a>
      </div>
    `;
    quizNext.style.display = "none";
    quizBack.style.display = "none";
  }

  quizNext.addEventListener("click", () => {
    if (answers[quizStep] === undefined) {
      quizContent.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(0)" }],
        { duration: 260 }
      );
      return;
    }

    if (quizStep < questions.length - 1) {
      quizStep++;
      renderQuestion();
    } else {
      showResult();
    }
  });

  quizBack.addEventListener("click", () => {
    if (quizStep > 0) {
      quizStep--;
      renderQuestion();
    }
  });

  renderQuestion();

  // Footer year
  document.querySelector("#year").textContent = new Date().getFullYear();
});

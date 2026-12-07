export interface JobPageFixture {
  url: string;
  title: string;
  html: string;
}

export const JSON_LD_JOB_POSTING_HTML: JobPageFixture = {
  url: 'https://careers.linear.app/jobs/staff-frontend',
  title: 'Staff Frontend Engineer — Linear',
  html: `<!doctype html>
<html>
  <head>
    <title>Staff Frontend Engineer — Linear</title>
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "name": "Linear Careers"
          },
          {
            "@type": "JobPosting",
            "title": "Staff Frontend Engineer",
            "hiringOrganization": {
              "@type": "Organization",
              "name": "Linear"
            },
            "jobLocationType": "TELECOMMUTE",
            "jobLocation": {
              "@type": "Place",
              "address": {
                "@type": "PostalAddress",
                "addressLocality": "San Francisco",
                "addressRegion": "CA"
              }
            },
            "baseSalary": {
              "@type": "MonetaryAmount",
              "currency": "USD",
              "value": {
                "@type": "QuantitativeValue",
                "minValue": 145000,
                "maxValue": 175000,
                "unitText": "YEAR"
              }
            },
            "description": "<p>Build fast, keyboard-first web software.</p><ul><li>Own React &amp; TypeScript architecture</li><li>Mentor senior engineers</li></ul>"
          }
        ]
      }
    </script>
  </head>
  <body>
    <main>
      <h1>Staff Frontend Engineer</h1>
    </main>
  </body>
</html>`,
};

export const LINKEDIN_JOB_HTML: JobPageFixture = {
  url: 'https://www.linkedin.com/jobs/view/3981234567/?trk=public_jobs_topcard-title',
  title: 'Principal Platform Engineer | Figma | LinkedIn',
  html: `<!doctype html>
<html>
  <head>
    <title>Principal Platform Engineer | Figma | LinkedIn</title>
  </head>
  <body>
    <div class="job-details-jobs-unified-top-card__content--two-pane">
      <h1 class="job-details-jobs-unified-top-card__job-title">Principal Platform Engineer</h1>
      <div class="job-details-jobs-unified-top-card__company-name">
        <a href="/company/figma">Figma</a>
      </div>
      <div class="job-details-jobs-unified-top-card__primary-description-container">
        <span>San Francisco, CA</span>
      </div>
      <span class="ui-label">Hybrid</span>
      <div class="job-details-preferences-and-skills__pill">$190,000/yr - $230,000/yr</div>
    </div>
    <div id="job-details">
      <p>Design and scale core developer infrastructure for collaborative design tools.</p>
      <p>Experience with distributed systems and TypeScript required.</p>
    </div>
  </body>
</html>`,
};

export const GREENHOUSE_JOB_HTML: JobPageFixture = {
  url: 'https://boards.greenhouse.io/anthropic/jobs/4412980?gh_src=abc123',
  title: 'Security Engineer at Anthropic',
  html: `<!doctype html>
<html>
  <head>
    <title>Security Engineer at Anthropic</title>
  </head>
  <body>
    <div id="app_body">
      <div class="app-title">Security Engineer</div>
      <span class="company-name">at Anthropic</span>
      <div class="location">New York, NY; San Francisco, CA</div>
      <div id="content">
        <p>Protect critical AI model weights and production cloud infrastructure.</p>
        <p>Compensation: $200,000 - $250,000 USD.</p>
      </div>
    </div>
  </body>
</html>`,
};

export const LEVER_JOB_HTML: JobPageFixture = {
  url: 'https://jobs.lever.co/vercel/9b7f4d20-1122-3344-5566-778899aabbcc?lever-source=Indeed',
  title: 'Vercel - Developer Experience Engineer',
  html: `<!doctype html>
<html>
  <head>
    <title>Vercel - Developer Experience Engineer</title>
    <meta property="og:site_name" content="Vercel" />
  </head>
  <body>
    <div class="posting-headline">
      <h2>Developer Experience Engineer</h2>
      <div class="posting-categories">
        <div class="sort-by-time posting-category medium-category-label location">Remote - United States</div>
        <div class="sort-by-time posting-category medium-category-label workplaceTypes">Remote</div>
      </div>
    </div>
    <div class="section page-centered" data-qa="job-description">
      <p>Improve build tooling, CLI ergonomics, and documentation workflows for Next.js developers.</p>
    </div>
  </body>
</html>`,
};

export const WORKDAY_JOB_HTML: JobPageFixture = {
  url: 'https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Senior-Compiler-Engineer_JR1988112',
  title: 'Senior Compiler Engineer',
  html: `<!doctype html>
<html>
  <head>
    <title>Senior Compiler Engineer</title>
    <meta property="og:site_name" content="NVIDIA" />
  </head>
  <body>
    <div data-automation-id="jobPostingHeader">Senior Compiler Engineer</div>
    <div data-automation-id="locations">
      <dl><dt>Locations</dt><dd>US, CA, Santa Clara</dd></dl>
    </div>
    <div data-automation-id="jobPostingDescription">
      <p>Optimize CUDA LLVM backend passes for next-generation GPU architectures.</p>
      <p>Base salary range: $160,000 - $245,000.</p>
    </div>
  </body>
</html>`,
};

export const UNSTRUCTURED_STARTUP_HTML: JobPageFixture = {
  url: 'https://oxide.computer/careers/staff-systems-engineer?utm_source=hn&ref=frontpage',
  title: 'Staff Systems Engineer at Oxide Computer',
  html: `<!doctype html>
<html>
  <head>
    <title>Staff Systems Engineer at Oxide Computer</title>
    <meta property="og:site_name" content="Oxide Computer" />
    <meta property="og:title" content="Staff Systems Engineer" />
  </head>
  <body>
    <nav>
      <a href="/">Home</a>
      <a href="/product">Product</a>
      <a href="/careers">Careers</a>
      <span>Navigation Menu Noise Should Not Appear In Excerpt</span>
    </nav>
    <main>
      <article>
        <h1>Staff Systems Engineer</h1>
        <p>Location: Remote (US). Full-time role.</p>
        <p>Compensation is $185,000 - $210,000 plus equity.</p>
        <p>Work on Rust firmware, illumos kernel services, and rack-scale control planes.</p>
        <p>Questions? Email <a href="mailto:talent@oxide.computer">talent@oxide.computer</a>.</p>
      </article>
    </main>
    <footer>
      <p>Copyright 2026 Oxide Computer Company. Footer Noise Should Be Excluded.</p>
    </footer>
    <script>console.log('tracking script noise');</script>
  </body>
</html>`,
};

export const MESSY_AMBIGUOUS_PAGE_HTML: JobPageFixture = {
  url: 'https://stealth-robotics.example.com/open-role-42',
  title: 'Join Our Team',
  html: `<!doctype html>
<html>
  <head>
    <title>Join Our Team</title>
  </head>
  <body>
    <div class="wrapper">
      <p>We are hiring a Founding Autonomy Engineer at Stealth Robotics Co.</p>
      <p>Based in Austin, TX (Hybrid). Pay band $170k - $200k.</p>
      <p>Reach out to hiring@stealth-robotics.example.com with your portfolio.</p>
    </div>
  </body>
</html>`,
};

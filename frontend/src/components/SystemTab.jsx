import React from "react";
import { SYSTEM_ARCHITECTURE } from "../data/referenceData";

export default function SystemTab() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
          System Overview
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Architecture</h1>
        <p className="text-sm text-emerald-100/60">
          Custom roadmap.sh/full-stack IoT architecture: React + Chart.js, Node.js + Express, PostgreSQL, Redis, ESP32 + ESP32-CAM, AWS (VPC, EC2, S3, SES, Route53), Monit, GitHub Actions, Ansible, and Terraform.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {SYSTEM_ARCHITECTURE.map((item) => (
          <article
            key={item.title}
            className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4"
          >
            <h2 className="text-sm font-bold text-emerald-300">{item.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-emerald-100/70">
              {item.description}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}

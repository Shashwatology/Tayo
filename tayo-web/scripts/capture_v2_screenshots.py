import os
import time
from playwright.sync_api import sync_playwright

def capture_screenshots():
    out_dir = r"d:\Intership Mailer\tayo-web\docs\screenshots"
    os.makedirs(out_dir, exist_ok=True)
    
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        
        # 1. Desktop Viewport (1440 x 960)
        page = browser.new_page(viewport={"width": 1440, "height": 960})
        print("Navigating to http://localhost:3000...")
        page.goto("http://localhost:3000", wait_until="networkidle")
        
        # Wait for loader to finish and settle (3 seconds)
        time.sleep(3.2)
        
        # Capture 01: Hero & Workspace Engine
        hero_path = os.path.join(out_dir, "01_hero_workspace_desktop.png")
        page.screenshot(path=hero_path)
        print(f"Captured: {hero_path}")
        
        # Click on Max Planck opportunity to test interactive reasoning change
        mpi_button = page.locator("button:has-text('Max Planck Institute')")
        if mpi_button.count() > 0:
            mpi_button.first.click()
            time.sleep(0.5)
            mpi_path = os.path.join(out_dir, "02_hero_workspace_mpi_selected.png")
            page.screenshot(path=mpi_path)
            print(f"Captured: {mpi_path}")

        # Scroll to The Problem & 6-Stage Narrative
        scroll_story = page.locator("#how-it-works")
        if scroll_story.count() > 0:
            scroll_story.scroll_into_view_if_needed()
            time.sleep(0.6)
            story_path = os.path.join(out_dir, "03_signature_scroll_story_desktop.png")
            page.screenshot(path=story_path)
            print(f"Captured: {story_path}")
            
            # Click step 04 (Verify) and step 05 (Match)
            verify_btn = page.locator("button:has-text('VERIFY')")
            if verify_btn.count() > 0:
                verify_btn.first.click()
                time.sleep(0.4)
                verify_path = os.path.join(out_dir, "04_scroll_story_verify_step.png")
                page.screenshot(path=verify_path)
                print(f"Captured: {verify_path}")

        # Scroll to Product Architecture (5 Layers)
        arch = page.locator("#product")
        if arch.count() > 0:
            arch.scroll_into_view_if_needed()
            time.sleep(0.6)
            arch_path = os.path.join(out_dir, "05_product_architecture_desktop.png")
            page.screenshot(path=arch_path)
            print(f"Captured: {arch_path}")

        # Scroll to Why TAYO Signature Matrix
        why_sec = page.locator("#why-tayo")
        if why_sec.count() > 0:
            why_sec.scroll_into_view_if_needed()
            time.sleep(0.6)
            why_path = os.path.join(out_dir, "06_why_tayo_matrix_desktop.png")
            page.screenshot(path=why_path)
            print(f"Captured: {why_path}")

        # Scroll to Pricing & Footer
        pricing_sec = page.locator("#pricing")
        if pricing_sec.count() > 0:
            pricing_sec.scroll_into_view_if_needed()
            time.sleep(0.6)
            pricing_path = os.path.join(out_dir, "07_pricing_desktop.png")
            page.screenshot(path=pricing_path)
            print(f"Captured: {pricing_path}")

        # 2. Mobile Viewport (375 x 812) - iPhone size
        mobile_page = browser.new_page(viewport={"width": 375, "height": 812})
        mobile_page.goto("http://localhost:3000", wait_until="networkidle")
        time.sleep(3.2)
        
        mobile_hero_path = os.path.join(out_dir, "08_mobile_hero.png")
        mobile_page.screenshot(path=mobile_hero_path)
        print(f"Captured: {mobile_hero_path}")
        
        # Scroll mobile down to workspace
        mobile_page.evaluate("window.scrollBy(0, 500)")
        time.sleep(0.5)
        mobile_workspace_path = os.path.join(out_dir, "09_mobile_workspace.png")
        mobile_page.screenshot(path=mobile_workspace_path)
        print(f"Captured: {mobile_workspace_path}")

        browser.close()
        print("All visual verification captures completed successfully.")

if __name__ == "__main__":
    capture_screenshots()

import os
import math
from PIL import Image, ImageDraw, ImageFont
import cv2
import numpy as np

def generate_loader_assets():
    out_dir = r"d:\Intership Mailer\tayo-web\public\brand\animation"
    os.makedirs(out_dir, exist_ok=True)
    
    width, height = 480, 280
    bg_color = (248, 247, 243) # #F8F7F3
    black = (17, 17, 17)       # #111111
    gray = (102, 102, 102)     # #666666
    light_border = (231, 228, 220) # #E7E4DC
    blue_accent = (37, 99, 235) # #2563EB
    
    fps = 24
    duration = 2.5
    total_frames = int(fps * duration) # 60 frames
    
    # Pre-calculate cursive points for "Tayo" script reveal
    # T bar and stem, a, y, o
    t_bar = [(170 + i*1.2, 115 - 5*math.sin(i*0.06)) for i in range(50)]
    t_stem = [(198 - i*0.3, 110 + i*1.0) for i in range(50)]
    t_stem += [(183 + i*0.4, 160 - 4*math.sin(i*0.1)) for i in range(20)]
    a_curve = [(210 + 10*math.cos(a), 148 + 10*math.sin(a)) for a in np.linspace(0, 2*math.pi, 30)]
    a_stem = [(220, 140 + i*0.8) for i in range(25)]
    y_curve = [(230 + i*0.4, 140 + i*0.4) for i in range(25)]
    y_stem = [(240 - i*0.4, 140 + i*1.2) for i in range(40)]
    o_curve = [(265 + 10*math.cos(a), 148 + 10*math.sin(a)) for a in np.linspace(0, 2*math.pi, 30)]
    
    all_points = t_bar + t_stem + a_curve + a_stem + y_curve + y_stem + o_curve
    total_pts = len(all_points)

    frames_pil = []
    frames_cv = []

    for frame_idx in range(total_frames):
        t = frame_idx / fps # time in seconds
        
        img = Image.new("RGB", (width, height), bg_color)
        draw = ImageDraw.Draw(img)
        
        # 0.0 - 0.25s: Blank warm cream canvas
        if t < 0.25:
            pass
        # 0.25 - 1.15s: Handwritten stroke drawing
        elif t < 1.15:
            progress = (t - 0.25) / (1.15 - 0.25)
            pts_to_draw = int(progress * total_pts)
            if pts_to_draw > 1:
                draw.line(all_points[:pts_to_draw], fill=black, width=3, joint="curve")
                # Luminous pen tip / beacon
                tip_x, tip_y = all_points[pts_to_draw - 1]
                draw.ellipse([tip_x - 3, tip_y - 3, tip_x + 3, tip_y + 3], fill=blue_accent)
        # 1.15 - 1.55s: Resolves into official TAYO wordmark
        elif t < 1.55:
            # Crossfade from cursive to wordmark
            fade_progress = (t - 1.15) / (1.55 - 1.15)
            # Draw remaining fading stroke
            stroke_alpha = int(255 * (1.0 - fade_progress))
            if stroke_alpha > 20:
                draw.line(all_points, fill=(17, 17, 17), width=3)
            
            # Wordmark appears
            # Draw official mark + wordmark
            ox, oy = 155, 115
            # Mark
            draw.line([(ox+6, oy+11), (ox+28, oy+11)], fill=black, width=3)
            draw.line([(ox+17, oy+11), (ox+17, oy+21), (ox+9, oy+29)], fill=black, width=3)
            draw.line([(ox+17, oy+21), (ox+23, oy+27)], fill=black, width=3)
            draw.ellipse([ox+22, oy+26, ox+27, oy+31], fill=black)
            
            # Wordmark letters
            # T
            draw.line([(ox+44, oy+11), (ox+64, oy+11)], fill=black, width=3)
            draw.line([(ox+54, oy+11), (ox+54, oy+29)], fill=black, width=3)
            # A
            draw.line([(ox+71, oy+29), (ox+80, oy+11), (ox+89, oy+29)], fill=black, width=3)
            draw.line([(ox+74, oy+23), (ox+86, oy+23)], fill=black, width=3)
            # Y
            draw.line([(ox+96, oy+11), (ox+105, oy+20), (ox+114, oy+11)], fill=black, width=3)
            draw.line([(ox+105, oy+20), (ox+105, oy+29)], fill=black, width=3)
            # O
            draw.rounded_rectangle([ox+121, oy+11, ox+139, oy+29], radius=9, outline=black, width=3)
            
        # 1.55 - 2.5s: Settled Wordmark + Loading line expands 0% -> 100%
        else:
            ox, oy = 155, 115
            # Mark
            draw.line([(ox+6, oy+11), (ox+28, oy+11)], fill=black, width=3)
            draw.line([(ox+17, oy+11), (ox+17, oy+21), (ox+9, oy+29)], fill=black, width=3)
            draw.line([(ox+17, oy+21), (ox+23, oy+27)], fill=black, width=3)
            draw.ellipse([ox+22, oy+26, ox+27, oy+31], fill=black)
            
            # Wordmark letters
            # T
            draw.line([(ox+44, oy+11), (ox+64, oy+11)], fill=black, width=3)
            draw.line([(ox+54, oy+11), (ox+54, oy+29)], fill=black, width=3)
            # A
            draw.line([(ox+71, oy+29), (ox+80, oy+11), (ox+89, oy+29)], fill=black, width=3)
            draw.line([(ox+74, oy+23), (ox+86, oy+23)], fill=black, width=3)
            # Y
            draw.line([(ox+96, oy+11), (ox+105, oy+20), (ox+114, oy+11)], fill=black, width=3)
            draw.line([(ox+105, oy+20), (ox+105, oy+29)], fill=black, width=3)
            # O
            draw.rounded_rectangle([ox+121, oy+11, ox+139, oy+29], radius=9, outline=black, width=3)
            
            # Loading line 1.55 - 2.35s
            track_x1, track_x2 = 170, 310
            track_y = 168
            draw.line([(track_x1, track_y), (track_x2, track_y)], fill=light_border, width=2)
            
            line_progress = min(1.0, max(0.0, (t - 1.55) / (2.20 - 1.55)))
            fill_x2 = track_x1 + (track_x2 - track_x1) * line_progress
            if fill_x2 > track_x1:
                draw.line([(track_x1, track_y), (fill_x2, track_y)], fill=black, width=2)
                # Traveling blue point
                pt_x = fill_x2
                draw.ellipse([pt_x - 3, track_y - 3, pt_x + 3, track_y + 3], fill=blue_accent)
                
            # Subtitle "YOUR NEXT MOVE"
            if t > 1.8:
                try:
                    font = ImageFont.load_default()
                    draw.text((195, 185), "YOUR NEXT MOVE", fill=gray, font=font)
                except Exception:
                    pass

        frames_pil.append(img)
        # Convert RGB to BGR for OpenCV
        frames_cv.append(cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR))

    # Save GIF
    gif_path = os.path.join(out_dir, "tayo-loader.gif")
    frames_pil[0].save(
        gif_path,
        save_all=True,
        append_images=frames_pil[1:],
        duration=int(1000 / fps),
        loop=0,
        optimize=True
    )
    print(f"Saved GIF: {gif_path} ({os.path.getsize(gif_path)} bytes)")

    # Save WebM via cv2
    webm_path = os.path.join(out_dir, "tayo-loader.webm")
    try:
        fourcc = cv2.VideoWriter_fourcc(*'VP80')
        out_video = cv2.VideoWriter(webm_path, fourcc, fps, (width, height))
        for f in frames_cv:
            out_video.write(f)
        out_video.release()
        if os.path.exists(webm_path) and os.path.getsize(webm_path) > 0:
            print(f"Saved WebM: {webm_path} ({os.path.getsize(webm_path)} bytes)")
        else:
            # Fallback mp4/webm with alternative fourcc
            fourcc2 = cv2.VideoWriter_fourcc(*'mp4v')
            out_video2 = cv2.VideoWriter(webm_path, fourcc2, fps, (width, height))
            for f in frames_cv:
                out_video2.write(f)
            out_video2.release()
            print(f"Saved fallback video to {webm_path}")
    except Exception as e:
        print(f"WebM export notice: {e}")

if __name__ == "__main__":
    generate_loader_assets()

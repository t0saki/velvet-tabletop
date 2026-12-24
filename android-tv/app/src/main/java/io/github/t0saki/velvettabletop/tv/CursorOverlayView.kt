package io.github.t0saki.velvettabletop.tv

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.util.AttributeSet
import android.view.View

class CursorOverlayView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    var cursorX: Float = 640f
        private set
    var cursorY: Float = 360f
        private set

    var cursorActive: Boolean = false
        set(value) {
            field = value
            if (value && width > 0 && height > 0) {
                cursorX = cursorX.coerceIn(0f, width.toFloat())
                cursorY = cursorY.coerceIn(0f, height.toFloat())
            }
            visibility = if (value) VISIBLE else GONE
            invalidate()
        }

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#F5D37A")
        style = Paint.Style.FILL
    }

    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#0B0D13")
        style = Paint.Style.STROKE
        strokeWidth = 3.5f
        strokeJoin = Paint.Join.ROUND
    }

    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(90, 245, 211, 122)
        style = Paint.Style.FILL
    }

    private val pointerPath = Path()

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) {
            cursorX = w / 2f
            cursorY = h / 2f
        }
    }

    fun moveBy(dx: Float, dy: Float) {
        if (width <= 0 || height <= 0) return
        cursorX = (cursorX + dx).coerceIn(4f, width - 4f)
        cursorY = (cursorY + dy).coerceIn(4f, height - 4f)
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (!cursorActive) return

        val x = cursorX
        val y = cursorY
        canvas.drawCircle(x, y, 16f, ringPaint)

        pointerPath.reset()
        pointerPath.moveTo(x, y)
        pointerPath.lineTo(x, y + 32f)
        pointerPath.lineTo(x + 9f, y + 24f)
        pointerPath.lineTo(x + 15f, y + 36f)
        pointerPath.lineTo(x + 20f, y + 33f)
        pointerPath.lineTo(x + 14f, y + 21f)
        pointerPath.lineTo(x + 24f, y + 21f)
        pointerPath.close()

        canvas.drawPath(pointerPath, strokePaint)
        canvas.drawPath(pointerPath, fillPaint)
    }
}

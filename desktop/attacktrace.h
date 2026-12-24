#ifndef ATTACKTRACE_H
#define ATTACKTRACE_H

#include <QPixmap>
#include <QRect>

class AttackTrace
{
public:
    AttackTrace(int nowx,int nowy,int att,int type,int x,int y);
    QPixmap GetImage();
    QRectF GetRect();
    int gettype();
    int getatt();
    double getx();
    double gety();
    int getspe();
    double getcos();
    double getsin();
    void setPosition(double a,double b);
private:
    QPixmap Image;
    QRectF m_Rect;
    int attac;
    int speed;
    int type;
    double cos;
    double sin;
    // 斜射时单轴位移可能不足一像素，逐帧取整会改变弹道。
    double c_x;
    double c_y;
};

#endif
